/**
 * 문구 규칙 — 카탈로그(`messages/ko.json`)의 문구를 검사한다. CI(`rules.test.ts`)와 검수 앱(copy-studio)이 이
 * 파일 하나를 같이 쓴다. 규칙을 더하거나 바꿀 때는 여기만 고친다.
 *
 * - `error`: CI 가 실패한다. 꼭 필요한 예외는 `ALLOWED` 에 키와 이유를 적는다.
 * - `warning`: 검수 앱에 경고로만 보인다 (맥락에 따라 맞을 수 있다).
 *
 * import 없는 순수 TS 다 — 어느 앱·스크립트에서도 그대로 가져다 쓴다.
 */

export type CopySeverity = "error" | "warning";

export interface CopyIssue {
  key: string;
  rule: CopyRuleId;
  severity: CopySeverity;
  message: string;
  /** 바꿀 말 (있으면). */
  suggestion?: string;
}

export type CopyRuleId = "brand" | "investment-advice" | "plain-words" | "format" | "length";

interface Finding {
  message: string;
  suggestion?: string;
}

interface CopyRule {
  id: CopyRuleId;
  severity: CopySeverity;
  description: string;
  check: (text: string, key: string) => Finding[];
}

/** 키의 구역 (`settings_…` → `settings`). 구역별로 다르게 보는 규칙이 쓴다. */
export function keySection(key: string): string {
  return key.split("_")[0] ?? "";
}

const HANGUL = /[가-힣]/;

// ─── 표기 ──────────────────────────────────────────────────────────────────

/** 한국어 문구 안의 서비스 이름은 "씨드북" 으로 쓴다. */
const BRAND_MISSPELLINGS = /시드북|seedbook/i;

// ─── 투자 조언처럼 읽히지 않기 ─────────────────────────────────────────────

/**
 * 사고팔라고 권하거나 수익을 약속하는 말. 씨드북은 계산 결과만 말한다 (`@seedbook/domain/notifications` 머리 주석).
 */
export const INVESTMENT_ADVICE_PHRASES: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /(?:^|[^가-힣])(?:사|파)세요/, label: "사세요·파세요" },
  { pattern: /(?:매수|매도|구매|투자)(?:하세요|해\s?보세요|하시길)/, label: "매수·매도하세요" },
  { pattern: /(?:사|팔)아야\s?(?:해요|합니다|할|돼요)/, label: "사야·팔아야 해요" },
  { pattern: /추천/, label: "추천" },
  { pattern: /유망/, label: "유망" },
  { pattern: /수익\s?(?:을\s?)?보장|보장된\s?수익|확실한\s?수익/, label: "수익 보장" },
  { pattern: /(?:오를|떨어질)\s?(?:거|것)(?:예요|이에요|입니다|같아요)/, label: "오를 거예요" },
];

/** 푸시(`push_*`)는 더 엄격하게 — 사고파는 말 자체를 쓰지 않는다. */
const PUSH_TRADE_WORDS = /매수|매도|사고\s?팔|팔고\s?사/;

// ─── 쉬운 말 ───────────────────────────────────────────────────────────────

export interface PlainWord {
  word: RegExp;
  instead: string;
  /** 이 구역의 키에만 (없으면 모든 키). */
  sections?: readonly string[];
  why: string;
}

/**
 * 어려운 말 → 쉬운 말 (PR #156·#158·#159 에서 정한 말). 경고만 낸다.
 */
export const PLAIN_WORDS: readonly PlainWord[] = [
  { word: /이격/, instead: "기준 벗어남", why: "이격·이격률 대신 '기준' 하나로 말한다" },
  {
    word: /리밸런싱/,
    instead: "비중 다시 맞추기",
    sections: ["site"],
    why: "처음 보는 사람이 읽는 소개 사이트",
  },
  {
    word: /수확|바구니/,
    instead: "식물이 자라는 말 (씨앗·새싹·나무)",
    sections: ["site"],
    why: "앱 안의 비유는 소개 사이트에서 쓰지 않는다",
  },
  { word: /해\s?드려요/, instead: "해요", sections: ["site"], why: "높임을 겹치지 않는다" },
];

// ─── 길이 ──────────────────────────────────────────────────────────────────

/** 푸시 제목은 잠금 화면에서 잘리지 않게. */
export const PUSH_TITLE_MAX = 30;

export const COPY_RULES: readonly CopyRule[] = [
  {
    id: "brand",
    severity: "error",
    description: '한국어 문구 안의 서비스 이름은 "씨드북"',
    check: (text) =>
      HANGUL.test(text) && BRAND_MISSPELLINGS.test(text)
        ? [{ message: "서비스 이름은 씨드북으로 쓴다", suggestion: "씨드북" }]
        : [],
  },
  {
    id: "investment-advice",
    severity: "error",
    description: "사고팔라고 권하거나 수익을 약속하지 않는다",
    check: (text, key) => {
      const found: Finding[] = INVESTMENT_ADVICE_PHRASES.filter(({ pattern }) =>
        pattern.test(text)
      ).map(({ label }) => ({ message: `투자 조언처럼 읽힌다 (${label})` }));
      if (keySection(key) === "push" && PUSH_TRADE_WORDS.test(text)) {
        found.push({ message: "푸시는 사고파는 말을 쓰지 않는다 (계산 결과만)" });
      }
      return found;
    },
  },
  {
    id: "plain-words",
    severity: "warning",
    description: "어려운 말 대신 쉬운 말",
    check: (text, key) =>
      PLAIN_WORDS.filter(
        ({ word, sections }) => (!sections || sections.includes(keySection(key))) && word.test(text)
      ).map(({ word, instead, why }) => ({
        message: `"${text.match(word)?.[0]}" — ${why}`,
        suggestion: instead,
      })),
  },
  {
    id: "format",
    severity: "error",
    description: "앞뒤 공백·두 칸 공백·줄바꿈 없음",
    check: (text) => {
      const found: Finding[] = [];
      if (text !== text.trim()) found.push({ message: "앞이나 뒤에 공백이 있다" });
      if (/ {2,}/.test(text)) found.push({ message: "공백이 두 칸 이상이다" });
      if (/[\n\r\t]/.test(text)) found.push({ message: "줄바꿈·탭이 있다 (화면에서 나눈다)" });
      if (text.length === 0) found.push({ message: "빈 문구" });
      return found;
    },
  },
  {
    id: "length",
    severity: "warning",
    description: `푸시 제목은 ${PUSH_TITLE_MAX}자 이하`,
    check: (text, key) =>
      keySection(key) === "push" && key.endsWith("_title") && text.length > PUSH_TITLE_MAX
        ? [{ message: `푸시 제목이 ${text.length}자다 (${PUSH_TITLE_MAX}자 이하)` }]
        : [],
  },
];

/**
 * 규칙 예외 — 규칙 → 키 → 이유. 이유 없이 넣지 않는다.
 */
export const ALLOWED: Partial<Record<CopyRuleId, Record<string, string>>> = {
  "investment-advice": {
    rebalancing_start_agree_not_advice:
      "추천이 아니라고 밝히는 시작 전 동의 문구 — 사용자가 이 문장에 동의해야 리밸런싱을 시작한다",
    site_home_fact_no_management_description:
      "종목을 추천하지 않는다고 밝히는 소개 사이트 문구 — 씨드북이 하지 않는 일을 알린다",
    common_onboarding_nickname_reroll:
      "가입 단계의 닉네임을 다시 뽑는 버튼 — 투자와 상관없는 닉네임 추천이다",
  },
};

/** 키 이름: 소문자·숫자·`_`, `<구역>_<화면>_<역할>` (공용 `common_…` 은 화면 없이 `<구역>_<역할>`). */
export const KEY_NAME = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;

/** 키의 첫 마디로 쓸 수 있는 구역 — 앱 경로 구역 + 공용 문구. */
export const KEY_SECTIONS = [
  "common",
  "home",
  "accounts",
  "portfolios",
  "rebalancing",
  "settings",
  "notify",
  "push",
  "site",
  "error",
] as const;

/** 카탈로그 전체를 검사한다. 예외(`ALLOWED`)에 있는 것은 빼고 돌려준다. */
export function lintCopy(catalog: Readonly<Record<string, string>>): CopyIssue[] {
  const issues: CopyIssue[] = [];
  for (const [key, text] of Object.entries(catalog)) {
    if (!KEY_NAME.test(key) || !(KEY_SECTIONS as readonly string[]).includes(keySection(key))) {
      issues.push({
        key,
        rule: "format",
        severity: "error",
        message: `키 이름은 <구역>_<화면>_<역할> (구역: ${KEY_SECTIONS.join("·")})`,
      });
    }
    for (const rule of COPY_RULES) {
      if (ALLOWED[rule.id]?.[key]) continue;
      for (const finding of rule.check(text, key)) {
        issues.push({ key, rule: rule.id, severity: rule.severity, ...finding });
      }
    }
  }
  return issues;
}
