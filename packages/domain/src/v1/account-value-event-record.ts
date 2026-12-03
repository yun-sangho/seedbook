import { isDateString } from "./account-snapshot-record";

/**
 * 계좌 금액을 바꾼 사용자 행동 하나 (변경 이벤트 기록). 일별 기록(`investment_account_snapshot`·`portfolio_snapshot`)은
 * 하루 한 값이라 덮어쓰지만, 이벤트는 덮어쓰지 않고 계속 쌓인다 — 그날 기록이 왜 바뀌었는지 남긴다. 서버
 * (`account_value_event`, cloud 모드 — 동기화 push 가 바꾼 것)·기기 기록(local 모드)·모드 전환 API
 * (`/api/account-value-events`)가 같은 모양과 검증을 쓴다. 클라이언트도 쓰므로 DB 를 import 하지 않는다.
 *
 * - `portfolioId`: 그때 계좌가 연결된 포트폴리오 (연결·해제는 그 포트폴리오). 포트폴리오의 이유는 이것으로 찾는다.
 * - `market`·`ticker`·`name`: 종목 이벤트는 그 종목, 현금 이벤트는 `name` 에 항목 이름 (예수금 등).
 * - `before`·`after`: 수량(종목) 또는 금액(현금, 원). 추가는 `before` 가, 삭제는 `after` 가 null.
 * - `totalValue`: 그 뒤 그날 계좌 총액 (원). 계산하지 못했으면 null.
 * - 투자원금처럼 평가금액을 바꾸지 않는 변경은 이벤트가 아니다. 자동 기록(23:59)도 이벤트를 만들지 않는다.
 */
export const VALUE_EVENT_KINDS = [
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

export type ValueEventKind = (typeof VALUE_EVENT_KINDS)[number];

export interface AccountValueEventPayload {
  id: string;
  accountId: string;
  portfolioId: string | null;
  /** 일어난 KST 날짜. */
  date: string;
  /** 일어난 시각 (ISO). */
  occurredAt: string;
  /** `VALUE_EVENT_KINDS` — 새 앱이 더한 종류도 받는다 (open). */
  kind: string;
  market: string | null;
  ticker: string | null;
  name: string | null;
  before: number | null;
  after: number | null;
  totalValue: number | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_TEXT = 200;

const optionalText = (value: unknown): string | null | undefined =>
  value === undefined || value === null
    ? null
    : typeof value === "string" && value.length <= MAX_TEXT
      ? value
      : undefined;

const optionalNumber = (value: unknown): number | null | undefined =>
  value === undefined || value === null
    ? null
    : typeof value === "number" && Number.isFinite(value)
      ? value
      : undefined;

/** 모양이 맞는 이벤트만 남긴다. 배열이 아니면 null. */
export function parseValueEventPayloads(value: unknown): AccountValueEventPayload[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item): AccountValueEventPayload[] => {
    if (typeof item !== "object" || item === null) return [];
    const e = item as Record<string, unknown>;
    const portfolioId = e.portfolioId ?? null;
    const market = optionalText(e.market);
    const ticker = optionalText(e.ticker);
    const name = optionalText(e.name);
    const before = optionalNumber(e.before);
    const after = optionalNumber(e.after);
    const totalValue = e.totalValue ?? null;
    if (
      typeof e.id !== "string" ||
      !UUID_RE.test(e.id) ||
      typeof e.accountId !== "string" ||
      !UUID_RE.test(e.accountId) ||
      (portfolioId !== null && (typeof portfolioId !== "string" || !UUID_RE.test(portfolioId))) ||
      !isDateString(e.date) ||
      typeof e.occurredAt !== "string" ||
      Number.isNaN(Date.parse(e.occurredAt)) ||
      typeof e.kind !== "string" ||
      e.kind.length === 0 ||
      e.kind.length > MAX_TEXT ||
      market === undefined ||
      ticker === undefined ||
      name === undefined ||
      before === undefined ||
      after === undefined ||
      (totalValue !== null && !Number.isSafeInteger(totalValue))
    ) {
      return [];
    }
    return [
      {
        id: e.id,
        accountId: e.accountId,
        portfolioId: portfolioId as string | null,
        date: e.date,
        occurredAt: new Date(e.occurredAt).toISOString(),
        kind: e.kind,
        market,
        ticker,
        name,
        before,
        after,
        totalValue: totalValue as number | null,
      },
    ];
  });
}
