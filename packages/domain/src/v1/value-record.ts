import { kstDateString } from "../kst";
import { uuidv5 } from "../uuid-v5";

/**
 * 계좌·포트폴리오 기록 (`account_value_record`·`portfolio_value_record`). 금액이 어떻게 바뀌어 왔는지를 한 줄씩 쌓는다 —
 * 사용자 행동 줄은 덮어쓰지 않는다. 서버(cloud)·기기(local)·모드 전환 API(`/api/value-records`)가 같은 모양과 검사를 쓴다.
 * 클라이언트도 쓰므로 DB 를 import 하지 않는다.
 *
 * 줄은 두 종류다.
 *   - **자동 반영 (`auto`)**: 하루 한 줄, 그날 총액. 키가 (대상, KST 날짜)로 정해져(`autoRecordId`) 같은 날은 한 줄을 고쳐
 *     쓴다 — cloud 는 서버가 매일 23:59 (값이 같아도), local 은 앱을 열 때마다 지금 값으로.
 *   - **사용자 행동**: 아래 목록의 행동마다 한 줄, 그 뒤 총액과 함께. **목록에 없는 행동은 기록하지 않는다** — 서버·기기·
 *     API 모두 이 목록으로 검사하고 목록 밖이거나 모양이 틀린 줄은 버린다. 행동을 더하려면 여기 목록·타입·`*_FIELDS`
 *     에 한 줄씩 더한다 (만드는 코드와 화면 문구는 `switch` 가 빠짐없이 다루게 되어 있어 타입 오류가 고칠 곳을 알려준다).
 *
 * 이름(계좌·포트폴리오·종목·현금)은 그때 값을 복사해 둔다 — 나중에 지우거나 이름을 바꿔도 그 줄만으로 읽힌다. id 는
 * 모으고 거르는 데만 쓰고 외래 키가 아니다. 금액은 원, 수량은 소수일 수 있다.
 */

/** 계좌 기록의 줄 종류. */
export const ACCOUNT_RECORD_KINDS = [
  "auto",
  "account_added",
  "account_removed",
  "holding_added",
  "holding_removed",
  "quantity_changed",
  "cash_added",
  "cash_removed",
  "cash_changed",
  "portfolio_linked",
  "portfolio_unlinked",
] as const;

/** 포트폴리오 기록의 줄 종류. 계좌 안의 종목·현금 변경은 담지 않는다. */
export const PORTFOLIO_RECORD_KINDS = [
  "auto",
  "account_linked",
  "account_unlinked",
  "rebalancing_completed",
  "criteria_changed",
  "drift_started",
  "drift_ended",
] as const;

export type AccountRecordKind = (typeof ACCOUNT_RECORD_KINDS)[number];
export type PortfolioRecordKind = (typeof PORTFOLIO_RECORD_KINDS)[number];

interface Stock {
  market: string;
  ticker: string;
  name: string;
}

/** 계좌 기록 한 줄이 무엇인지 (종류별 모양). */
export type AccountRecordAction =
  | { kind: "auto" }
  | { kind: "account_added" }
  | { kind: "account_removed" }
  | ({ kind: "holding_added"; after: number } & Stock)
  | ({ kind: "holding_removed"; before: number } & Stock)
  | ({ kind: "quantity_changed"; before: number; after: number } & Stock)
  | { kind: "cash_added"; name: string; after: number }
  | { kind: "cash_removed"; name: string; before: number }
  | { kind: "cash_changed"; name: string; before: number; after: number }
  /** `portfolioName` 은 연결한 포트폴리오. */
  | { kind: "portfolio_linked" }
  /** `portfolioName` 은 연결을 끊은 포트폴리오. */
  | { kind: "portfolio_unlinked" };

/** 계좌 기록의 `detail` — 종류별 모양 + 그때 계좌 이름·연결된 포트폴리오 이름. */
export type AccountRecordDetail = AccountRecordAction & {
  accountName: string;
  portfolioName: string | null;
};

/** 포트폴리오 기록 한 줄이 무엇인지. 계좌 연결·해제는 그 계좌 이름을 남긴다. */
export type PortfolioRecordAction =
  | { kind: "auto" }
  | { kind: "account_linked"; accountName: string }
  | { kind: "account_unlinked"; accountName: string }
  | { kind: "rebalancing_completed" }
  /** 리밸런싱 기준(목표 비중·벗어남 기준)이 바뀜. 전→후는 남기지 않는다. */
  | { kind: "criteria_changed" }
  /** 기준을 벗어남 — 이번 이탈의 시작 (`./drift-since`). */
  | { kind: "drift_started" }
  /** 기준 안으로 돌아옴 — 종가로 확인한 회복, 또는 판정할 계좌가 없어짐 (`./drift-since`). */
  | { kind: "drift_ended" };

export type PortfolioRecordDetail = PortfolioRecordAction & { portfolioName: string };

export interface AccountValueRecord {
  id: string;
  accountId: string;
  /** 일어난 시각 (ISO). KST 날짜는 `recordDate`. */
  occurredAt: string;
  /** 그 뒤 계좌 총액 (원). */
  totalValue: number;
  detail: AccountRecordDetail;
}

export interface PortfolioValueRecord {
  id: string;
  portfolioId: string;
  occurredAt: string;
  /** 그 뒤 포트폴리오 총액 (연결된 계좌 총액의 합, 원). 0원이면 줄을 남기지 않는다. */
  totalValue: number;
  detail: PortfolioRecordDetail;
}

/** 한 요청에서 받는 줄 수 상한 (계좌·포트폴리오 각각). 클라이언트는 이보다 작게 나눠 보낸다. */
export const MAX_VALUE_RECORDS_PER_REQUEST = 1000;

// ─── 검사 ───────────────────────────────────────────────────────────────────

type FieldType = "text" | "number";

/** 종류별 `detail` 칸 (공통 칸 밖). 타입(`AccountRecordAction`)과 같아야 한다 — `value-record.test.ts` 가 종류마다 본다. */
const ACCOUNT_FIELDS: { [K in AccountRecordKind]: Record<string, FieldType> } = {
  auto: {},
  account_added: {},
  account_removed: {},
  holding_added: { market: "text", ticker: "text", name: "text", after: "number" },
  holding_removed: { market: "text", ticker: "text", name: "text", before: "number" },
  quantity_changed: {
    market: "text",
    ticker: "text",
    name: "text",
    before: "number",
    after: "number",
  },
  cash_added: { name: "text", after: "number" },
  cash_removed: { name: "text", before: "number" },
  cash_changed: { name: "text", before: "number", after: "number" },
  portfolio_linked: {},
  portfolio_unlinked: {},
};

const PORTFOLIO_FIELDS: { [K in PortfolioRecordKind]: Record<string, FieldType> } = {
  auto: {},
  account_linked: { accountName: "text" },
  account_unlinked: { accountName: "text" },
  rebalancing_completed: {},
  criteria_changed: {},
  drift_started: {},
  drift_ended: {},
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 200;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_TEXT;
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** 종류가 목록에 있고 그 종류의 칸이 모두 맞으면 그 칸만 남긴 값, 아니면 null. */
function pickFields(
  detail: Record<string, unknown>,
  fieldsByKind: Record<string, Record<string, FieldType>>
): Record<string, unknown> | null {
  const kind = detail.kind;
  if (typeof kind !== "string" || !Object.hasOwn(fieldsByKind, kind)) return null;
  const picked: Record<string, unknown> = { kind };
  for (const [field, type] of Object.entries(fieldsByKind[kind]!)) {
    const value = detail[field];
    if (type === "text" ? !isText(value) : !isNumber(value)) return null;
    picked[field] = value;
  }
  return picked;
}

function parseCommon(item: unknown, subjectKey: "accountId" | "portfolioId") {
  if (typeof item !== "object" || item === null) return null;
  const r = item as Record<string, unknown>;
  const subjectId = r[subjectKey];
  if (
    typeof r.id !== "string" ||
    !UUID_RE.test(r.id) ||
    typeof subjectId !== "string" ||
    !UUID_RE.test(subjectId) ||
    typeof r.occurredAt !== "string" ||
    Number.isNaN(Date.parse(r.occurredAt)) ||
    !Number.isSafeInteger(r.totalValue) ||
    typeof r.detail !== "object" ||
    r.detail === null
  ) {
    return null;
  }
  return {
    id: r.id.toLowerCase(),
    subjectId: subjectId.toLowerCase(),
    occurredAt: new Date(r.occurredAt).toISOString(),
    totalValue: r.totalValue as number,
    detail: r.detail as Record<string, unknown>,
  };
}

/** 모양이 맞는 계좌 기록만 남긴다 (목록 밖 종류·틀린 칸은 버린다). 배열이 아니면 null. */
export function parseAccountValueRecords(value: unknown): AccountValueRecord[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item): AccountValueRecord[] => {
    const common = parseCommon(item, "accountId");
    if (!common) return [];
    const picked = pickFields(common.detail, ACCOUNT_FIELDS);
    const { accountName, portfolioName = null } = common.detail;
    if (!picked || !isText(accountName) || (portfolioName !== null && !isText(portfolioName))) {
      return [];
    }
    return [
      {
        id: common.id,
        accountId: common.subjectId,
        occurredAt: common.occurredAt,
        totalValue: common.totalValue,
        detail: { ...picked, accountName, portfolioName } as AccountRecordDetail,
      },
    ];
  });
}

/** 모양이 맞는 포트폴리오 기록만 남긴다. 배열이 아니면 null. */
export function parsePortfolioValueRecords(value: unknown): PortfolioValueRecord[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item): PortfolioValueRecord[] => {
    const common = parseCommon(item, "portfolioId");
    if (!common) return [];
    const picked = pickFields(common.detail, PORTFOLIO_FIELDS);
    const { portfolioName } = common.detail;
    if (!picked || !isText(portfolioName)) return [];
    return [
      {
        id: common.id,
        portfolioId: common.subjectId,
        occurredAt: common.occurredAt,
        totalValue: common.totalValue,
        detail: { ...picked, portfolioName } as PortfolioRecordDetail,
      },
    ];
  });
}

// ─── 자동 반영 ──────────────────────────────────────────────────────────────

/** 자동 반영 줄 id 의 uuidv5 namespace. 바꾸면 같은 날 줄이 둘이 된다. */
const AUTO_RECORD_NAMESPACE = "6f1c2d4e-8a3b-5c7d-9e0f-1a2b3c4d5e6f";

/** 대상(계좌·포트폴리오 id)의 `date`(KST) 자동 반영 줄 id — 서버·기기가 같은 값을 만들어 같은 날은 한 줄이다. */
export function autoRecordId(subjectId: string, date: string): string {
  return uuidv5(AUTO_RECORD_NAMESPACE, `${subjectId.toLowerCase()}|${date}`);
}

/** 서버 매일 자동 반영의 시각 — 그날 KST 23:59. */
export function dailyAutoRecordTime(date: string): string {
  return new Date(`${date}T23:59:00+09:00`).toISOString();
}

/** 줄의 KST 날짜. */
export function recordDate(record: { occurredAt: string }): string {
  return kstDateString(new Date(record.occurredAt));
}

/** 시간 순 (같으면 id 순 — uuidv7 은 만든 순서). */
export function compareRecords(
  a: { occurredAt: string; id: string },
  b: { occurredAt: string; id: string }
): number {
  return compare(a.occurredAt, b.occurredAt) || compare(a.id, b.id);
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** 최근부터 (같은 시각이면 id 가 큰 줄 — 나중에 만든 줄이 앞). `compareRecords` 의 반대. */
export function compareRecordsLatestFirst(
  a: { occurredAt: string; id: string },
  b: { occurredAt: string; id: string }
): number {
  return compareRecords(b, a);
}

// ─── 나눠 받기 (`GET /api/value-records` 쿼리) ──────────────────────────────

/**
 * 기록 화면이 필요한 만큼만 받는 쿼리 — 나중에 더한 것이다. 쿼리 없이 부르면(옛 앱·모드 전환) 지금처럼 전부를 받는다.
 *
 *   - `only=accounts` (`accountId` 를 주면 그 계좌만) / `only=portfolios` (`portfolioId` 를 주면 그 포트폴리오만)
 *   - `view=monthly` — 대상·달(KST)마다 그달 마지막 줄만, 시간 순 (월별 묶음·월별 내역 — 그 계산은 그달 마지막 줄만 쓴다).
 *     응답 `{ accounts }` 또는 `{ portfolios }`.
 *   - `view=month&month=YYYY-MM` — 그달(KST) 줄 전부와 대상마다 그달 앞 마지막 줄 하나, 시간 순 (그달 기록 화면 — 앞 줄로
 *     직전 달 대비를 계산한다). 응답 `{ accounts }` 또는 `{ portfolios }`.
 *   - 그 밖(쪽) — 최근부터 `limit` 줄 (`VALUE_RECORDS_PAGE_SIZE`, `MAX_VALUE_RECORDS_PAGE_SIZE` 까지), `before`(앞 쪽 마지막
 *     줄의 `valueRecordCursor`) 뒤부터. 응답 `{ accounts | portfolios, hasMore }`.
 */
export type ValueRecordsRequest = { only: "accounts" | "portfolios" } & ValueRecordsRange;

/** 받을 범위 — 대상 하나(또는 모두)의 월별 또는 한 쪽. */
export type ValueRecordsRange = {
  /** 이 계좌(`only=accounts`)·포트폴리오(`only=portfolios`)만. null 이면 모두. */
  subjectId: string | null;
} & (
  | { view: "monthly" }
  | { view: "month"; month: string }
  | { view: "page"; before: ValueRecordCursor | null; limit: number }
);

/**
 * 총액 기록 쿼리 (`only=totals`) — 나중에 더한 것이다. 쿼리가 더 없으면 전부(날짜 순, 그전 앱), `view=monthly` 면 달마다 그달
 * 마지막 줄, `view=month&month=YYYY-MM` 이면 그달 줄 전부와 그달 앞 마지막 줄 하나. 응답은 모두 `{ totals }` (날짜 순).
 */
export type TotalValueRecordsRequest = { only: "totals" } & (
  | { view: "all" }
  | { view: "monthly" }
  | { view: "month"; month: string }
);

/**
 * 이탈일 쿼리 (`only=drift`) — 나중에 더한 것이다. 이탈 중인 포트폴리오마다 이탈일(`./drift-since`), 응답
 * `{ drift: DriftSince[] }`. cloud 앱이 식물 시듦에 쓴다.
 */
export type DriftSinceRequest = { only: "drift" };

/** 포트폴리오 하나의 이탈일 (KST `YYYY-MM-DD`). */
export interface DriftSince {
  portfolioId: string;
  driftSince: string;
}

/** `{ drift }` 응답을 읽는다. 배열이 아니면 null, 모양이 틀린 칸은 버린다. */
export function parseDriftSince(value: unknown): DriftSince[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item): DriftSince[] => {
    if (typeof item !== "object" || item === null) return [];
    const { portfolioId, driftSince } = item as Record<string, unknown>;
    return typeof portfolioId === "string" &&
      UUID_RE.test(portfolioId) &&
      typeof driftSince === "string" &&
      DATE_RE.test(driftSince)
      ? [{ portfolioId: portfolioId.toLowerCase(), driftSince }]
      : [];
  });
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `YYYY-MM` 인지 (그달 기록 화면 주소·쿼리). */
export function isYearMonth(value: string): boolean {
  return MONTH_RE.test(value);
}

/** KST 달(`YYYY-MM`)의 시작(포함)·끝(제외) 시각 (ISO). */
export function kstMonthRange(month: string): { start: string; end: string } {
  const [year, mon] = month.split("-").map(Number) as [number, number];
  const kstMidnightOf = (y: number, m: number) =>
    new Date(Date.UTC(y, m - 1, 1) - 9 * 60 * 60 * 1000).toISOString();
  return { start: kstMidnightOf(year, mon), end: kstMidnightOf(year, mon + 1) };
}

/** 쪽 기준 — 이 줄보다 뒤(더 오래된) 줄부터. */
export interface ValueRecordCursor {
  occurredAt: string;
  id: string;
}

/** 한 쪽의 기본 줄 수. */
export const VALUE_RECORDS_PAGE_SIZE = 30;
/** 한 쪽의 줄 수 상한. */
export const MAX_VALUE_RECORDS_PAGE_SIZE = 100;

const SUBJECT_PARAM = { accounts: "accountId", portfolios: "portfolioId" } as const;
const CURSOR_SEPARATOR = "_";

/** 이 줄 다음(더 오래된 줄)부터 받는 커서 — `<ISO 시각>_<id>` (ISO 시각에는 `_` 가 없다). */
export function valueRecordCursor(record: { occurredAt: string; id: string }): string {
  return `${record.occurredAt}${CURSOR_SEPARATOR}${record.id}`;
}

/** 커서를 읽는다. 시각이 ISO(밀리초)가 아니거나 id 가 uuid 가 아니면 null. */
export function parseValueRecordCursor(value: string): ValueRecordCursor | null {
  const at = value.indexOf(CURSOR_SEPARATOR);
  if (at < 0) return null;
  const occurredAt = value.slice(0, at);
  const id = value.slice(at + 1);
  if (!UUID_RE.test(id)) return null;
  const time = Date.parse(occurredAt);
  if (Number.isNaN(time) || new Date(time).toISOString() !== occurredAt) return null;
  return { occurredAt, id: id.toLowerCase() };
}

/** 요청의 쿼리 문자열 (`?` 없이). */
export function valueRecordsQuery(request: ValueRecordsRequest): string {
  const params = new URLSearchParams({ only: request.only });
  if (request.subjectId !== null) params.set(SUBJECT_PARAM[request.only], request.subjectId);
  if (request.view === "monthly") {
    params.set("view", "monthly");
  } else if (request.view === "month") {
    params.set("view", "month");
    params.set("month", request.month);
  } else {
    params.set("limit", String(request.limit));
    if (request.before) params.set("before", valueRecordCursor(request.before));
  }
  return params.toString();
}

/** 총액 기록 요청의 쿼리 문자열 (`?` 없이). */
export function totalValueRecordsQuery(request: TotalValueRecordsRequest): string {
  const params = new URLSearchParams({ only: "totals" });
  if (request.view !== "all") params.set("view", request.view);
  if (request.view === "month") params.set("month", request.month);
  return params.toString();
}

/** `view=month` 의 달 — 없거나 `YYYY-MM` 이 아니면 null. */
function monthParam(params: URLSearchParams): string | null {
  const month = params.get("month");
  return month !== null && isYearMonth(month) ? month : null;
}

function parseTotalValueRecordsRequest(params: URLSearchParams): TotalValueRecordsRequest | null {
  const view = params.get("view");
  if (view === null) return { only: "totals", view: "all" };
  if (view === "monthly") return { only: "totals", view };
  if (view !== "month") return null;
  const month = monthParam(params);
  return month === null ? null : { only: "totals", view, month };
}

/**
 * 서버가 쿼리를 읽는다. `only` 가 없으면 `"all"` (전부 — 옛 앱·모드 전환), `only=totals` 면 총액 요청, `only=drift` 면 이탈일
 * 요청 (다른 쿼리가 붙으면 틀린 쿼리), 틀린 쿼리면 null
 * (모르는 `only`·다른 대상의 id·uuid 가 아닌 id·틀린 커서·범위 밖 `limit`·틀린 달).
 */
export function parseValueRecordsRequest(
  params: URLSearchParams
): ValueRecordsRequest | TotalValueRecordsRequest | DriftSinceRequest | "all" | null {
  const only = params.get("only");
  if (only === null) return "all";
  if (only === "totals") return parseTotalValueRecordsRequest(params);
  if (only === "drift") return [...params.keys()].length === 1 ? { only } : null;
  if (only !== "accounts" && only !== "portfolios") return null;
  const other = only === "accounts" ? SUBJECT_PARAM.portfolios : SUBJECT_PARAM.accounts;
  if (params.has(other)) return null;
  const subjectId = params.get(SUBJECT_PARAM[only]);
  if (subjectId !== null && !UUID_RE.test(subjectId)) return null;
  const base = { only, subjectId: subjectId?.toLowerCase() ?? null } as const;

  const view = params.get("view");
  if (view === "monthly") {
    return params.has("before") || params.has("limit") ? null : { ...base, view };
  }
  if (view === "month") {
    const month = monthParam(params);
    return month === null || params.has("before") || params.has("limit")
      ? null
      : { ...base, view, month };
  }
  if (view !== null) return null;
  const rawLimit = params.get("limit");
  const limit = rawLimit === null ? VALUE_RECORDS_PAGE_SIZE : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_VALUE_RECORDS_PAGE_SIZE) return null;
  const rawBefore = params.get("before");
  const before = rawBefore === null ? null : parseValueRecordCursor(rawBefore);
  if (rawBefore !== null && before === null) return null;
  return { ...base, view: "page", before, limit };
}

// ─── 총액 기록 ──────────────────────────────────────────────────────────────

/**
 * 총액 기록 (`total_value_record`) — 사용자의 모든 자산을 합친 하루 한 줄 (KST 날짜마다, 자동 반영만). cloud 는 서버가
 * 매일 23:59 에, local 은 기기가 앱을 열 때마다 그날 줄을 지금 값으로 고친다 (지난 날을 채우지 않는다). 계좌 기록과 같이
 * 모드 전환 API(`/api/value-records` 의 `totals`)로 오간다.
 *
 * `parts` 는 자산 종류별 합이다. 지금은 투자 계좌(`investments`)뿐이고, 자산 종류가 늘면 키만 늘어난다 (모르는 키도 받는다).
 */
export interface TotalValuePart {
  /** 평가금액 (원). */
  value: number;
  /** 투자원금 (원). */
  principal: number;
}

export interface TotalValueRecord {
  /** KST 날짜 (`YYYY-MM-DD`) — 사용자마다 하루 한 줄. */
  date: string;
  /** 마지막으로 고친 시각 (ISO). */
  occurredAt: string;
  /** 총 평가금액 (`parts` 의 합, 원). */
  totalValue: number;
  /** 총 투자원금 (`parts` 의 합, 원). */
  principal: number;
  detail: { parts: Record<string, TotalValuePart> };
}

/** 자산 종류 키 (`parts`) — 소문자·`_`. */
const PART_KEY_RE = /^[a-z][a-z_]{0,39}$/;
const MAX_PARTS = 20;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 자산 종류별 합으로 총액 기록 한 줄을 만든다 (총액·총 원금은 `parts` 의 합). */
export function totalValueRecord(
  date: string,
  occurredAt: string,
  parts: Record<string, TotalValuePart>
): TotalValueRecord {
  const values = Object.values(parts);
  return {
    date,
    occurredAt,
    totalValue: values.reduce((sum, p) => sum + p.value, 0),
    principal: values.reduce((sum, p) => sum + p.principal, 0),
    detail: { parts },
  };
}

function parseParts(value: unknown): Record<string, TotalValuePart> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_PARTS) return null;
  const parts: Record<string, TotalValuePart> = {};
  for (const [key, part] of entries) {
    if (!PART_KEY_RE.test(key) || typeof part !== "object" || part === null) return null;
    const { value: partValue, principal } = part as Record<string, unknown>;
    if (!Number.isSafeInteger(partValue) || !Number.isSafeInteger(principal)) return null;
    parts[key] = { value: partValue as number, principal: principal as number };
  }
  return parts;
}

/** 모양이 맞는 총액 기록만 남긴다 (같은 날짜는 마지막 줄). 배열이 아니면 null. */
export function parseTotalValueRecords(value: unknown): TotalValueRecord[] | null {
  if (!Array.isArray(value)) return null;
  const byDate = new Map<string, TotalValueRecord>();
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const r = item as Record<string, unknown>;
    if (
      typeof r.date !== "string" ||
      !DATE_RE.test(r.date) ||
      Number.isNaN(Date.parse(`${r.date}T00:00:00+09:00`)) ||
      typeof r.occurredAt !== "string" ||
      Number.isNaN(Date.parse(r.occurredAt)) ||
      typeof r.detail !== "object" ||
      r.detail === null
    ) {
      continue;
    }
    const parts = parseParts((r.detail as Record<string, unknown>).parts);
    if (!parts) continue;
    byDate.set(r.date, totalValueRecord(r.date, new Date(r.occurredAt).toISOString(), parts));
  }
  return [...byDate.values()].sort((a, b) => compare(a.date, b.date));
}
