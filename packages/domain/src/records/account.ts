import { defineRecord } from "../define-record";
import { f } from "../fields";

/**
 * 계좌가 있는 나라 (ISO 3166-1 alpha-2). 값 추가는 확장 (open enum) — 옛 앱은 모르는 값을 그대로 보관한다.
 * 나라를 더할 때는 `ACCOUNT_KINDS_BY_COUNTRY` 에 그 나라의 계좌 종류 표도 같이 둔다.
 */
export const ACCOUNT_COUNTRIES = ["KR"] as const;
export type AccountCountry = (typeof ACCOUNT_COUNTRIES)[number];
export const DEFAULT_ACCOUNT_COUNTRY: AccountCountry = "KR";

/**
 * 나라별 계좌 종류 표 (코드값, 보여 줄 이름은 문구 카탈로그 `accounts_kind_<country>_<kind>`, 나라는 소문자).
 * 세제 혜택 계좌(ISA·IRP·연금저축)처럼 나라마다 다른 제도를 값으로 판단할 수 있게 코드로 둔다.
 *
 * - `kinds`: 그 나라 계좌가 가질 수 있는 종류.
 * - `pickable`: 새 계좌를 만들 때 고를 수 있는 종류 (`kinds` 의 일부).
 */
export const ACCOUNT_KINDS_BY_COUNTRY = {
  KR: {
    kinds: ["general", "isa", "irp", "pension", "other"],
    pickable: ["general", "isa", "irp", "pension"],
  },
} as const satisfies Record<
  AccountCountry,
  { kinds: readonly string[]; pickable: readonly string[] }
>;

/**
 * 표에는 없지만 옛 앱이 만들 수 있는 종류 — 계속 받고 보여 주되 새로 고르지 않는다. 이 값을 받지 않으면 검증 강화
 * (깨는 변경)다.
 * - `foreign`: v5 가 옛 "해외 투자 계좌" 를 옮긴 값 (KR 계좌).
 */
export const LEGACY_ACCOUNT_KINDS = ["foreign"] as const;

type CountryKind = (typeof ACCOUNT_KINDS_BY_COUNTRY)[AccountCountry]["kinds"][number];
export type AccountKind = CountryKind | (typeof LEGACY_ACCOUNT_KINDS)[number];

/** `accountKind` 필드가 아는 값 — 모든 나라 표 + 옛 값. 값 추가는 확장 (open enum). */
export const ACCOUNT_KINDS: readonly AccountKind[] = [
  ...new Set<AccountKind>([
    ...Object.values(ACCOUNT_KINDS_BY_COUNTRY).flatMap((row) => row.kinds),
    ...LEGACY_ACCOUNT_KINDS,
  ]),
];

/** 나라의 계좌 종류 표. 모르는 나라(새 앱이 더한 나라)는 null. */
export function accountKindsOf(
  country: string
): (typeof ACCOUNT_KINDS_BY_COUNTRY)[AccountCountry] | null {
  return Object.hasOwn(ACCOUNT_KINDS_BY_COUNTRY, country)
    ? ACCOUNT_KINDS_BY_COUNTRY[country as AccountCountry]
    : null;
}

/** 새 계좌를 만들 때 고를 수 있는 종류. */
export function pickableAccountKinds(country: AccountCountry): readonly AccountKind[] {
  return ACCOUNT_KINDS_BY_COUNTRY[country].pickable;
}

/**
 * 투자 계좌 (`investment_account`). `portfolioId` 가 계좌 ↔ 포트폴리오 연결의 원본이다 —
 * "한 계좌 = 한 포트폴리오" 가 필드 하나로 보장된다 (설계 §2.3).
 *
 * - `country`: 계좌가 있는 나라. 계좌 종류 표(`ACCOUNT_KINDS_BY_COUNTRY`)와 계좌 통화를 정한다 (v6, 지금은 KR 뿐).
 * - 금액(`money`)은 그 행 통화의 최소 단위 정수다. 통화 칸이 없으면 계좌 통화 — 지금은 모두 KRW(원)라 통화 칸이
 *   없다 (v5 에서 `currency` 를 지웠다).
 * - 평가금액은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로 계산한다 (v5 에서 `currentValue` 를 지웠다).
 *   계좌의 하루 평가 기록은 서버 `investment_account_snapshot` (cloud) 과 기기 기록 (local) 이다.
 * - `principal`: 사용자가 적은 투자 원금 (계좌 통화 최소 단위, 지금은 원).
 * - `accountKind` 는 그 나라 표의 값이어야 하지만 검증은 필드 값 목록(`ACCOUNT_KINDS`, open)만 본다 — 나라와 맞지
 *   않는 값도 거부하지 않는다 (옛 앱·새 앱이 만든 값을 지우지 않는다).
 */
export const account = defineRecord({
  type: "account",
  table: "investment_account",
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    accountName: f.text(),
    accountKind: f.enum(ACCOUNT_KINDS, { default: "general" }),
    principal: f.money({ default: 0, normalize: ["finiteOrZero", "trunc"] }),
    color: f.text(),
    portfolioId: f.uuidRef({ nullable: true, default: null }),
    country: f.enum(ACCOUNT_COUNTRIES, { default: DEFAULT_ACCOUNT_COUNTRY }),
  },
});
