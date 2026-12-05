import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { uuidv7 } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";
import {
  type DriftJudgement,
  driftSinceByPortfolio,
  driftSinceFromRecords,
  nextDriftLine,
} from "@seedbook/domain/v1/drift-since";
import {
  type AccountValueRecord,
  autoRecordId,
  compareRecords,
  MAX_VALUE_RECORDS_PER_REQUEST,
  type PortfolioValueRecord,
  parseAccountValueRecords,
  parseDriftSince,
  parsePortfolioValueRecords,
  parseTotalValueRecords,
  type TotalValueRecord,
  totalValueRecord,
  totalValueRecordsQuery,
  type ValueRecordsRange,
  valueRecordsQuery,
} from "@seedbook/domain/v1/value-record";
import { recordsFromChanges } from "@seedbook/domain/v1/value-records-from-changes";
import { baselineChanges, type ValueBaseline } from "./value-record-baseline";

/**
 * 계좌·포트폴리오 기록의 기기 저장 (local 모드)과 서버와 주고받기 (`@seedbook/domain/v1/value-record`).
 *
 *   - **사용자 행동**: 마지막으로 본 상태(`ValueBaseline`)와 지금 상태를 비교해 바뀐 것마다 한 줄씩 쌓는다 (덮어쓰지
 *     않는다, 줄은 서버와 같은 `recordsFromChanges`). 총액은 화면과 같은 지금 시세로 계산한 값.
 *   - **자동 반영**: 계좌·포트폴리오마다 그날 한 줄 (`autoRecordId`), 그리고 모든 자산을 합친 총액 한 줄 (날짜마다) —
 *     앱을 열 때마다 지금 값으로 고친다. 앱을 열지 않은 날은 줄이 없다 (지난 날을 채우지 않는다). 포트폴리오가 0원이면
 *     그날 줄을 남기지 않는다.
 *
 * 계정 데이터라 `accountStorage` 를 거친다 (브라우저 localStorage, 앱은 `device_kv`). 기록과 기준 상태를 같이 고쳐
 * 쓰므로 한 번에 하나씩 돈다. 예전 기록 키(`account-snapshot-storage`·`portfolio-snapshot-storage`·
 * `account-value-event-storage` 등)는 읽지도 지우지도 않는다.
 */

export const ACCOUNT_VALUE_RECORDS_KEY = "account-value-records-storage";
export const PORTFOLIO_VALUE_RECORDS_KEY = "portfolio-value-records-storage";
export const TOTAL_VALUE_RECORDS_KEY = "total-value-records-storage";
export const VALUE_RECORD_BASELINE_KEY = "value-record-baseline";

const ENVELOPE_VERSION = 1;
/** `/api/value-records` 한 요청의 줄 수 (계좌·포트폴리오 각각). */
const RECORDS_PER_REQUEST = Math.min(500, MAX_VALUE_RECORDS_PER_REQUEST);

/** 앱이 받는 계좌·포트폴리오 기록 범위 — 월별 또는 그달 (쪽으로 받기는 서버에만 남아 있다). */
export type AppValueRecordsRange = Exclude<ValueRecordsRange, { view: "page" }>;

/** 앱이 받는 총액 기록 범위 — 월별 또는 그달. */
export type TotalValueRecordsRange = { view: "monthly" } | { view: "month"; month: string };

export interface LocalValueRecords {
  accounts: AccountValueRecord[];
  portfolios: PortfolioValueRecord[];
  /** 총액 기록 (날짜 순). */
  totals: TotalValueRecord[];
}

/** 지금 상태 — 비교할 상태와 계좌별 지금 총액 (지금 시세), 계좌 투자원금의 합 (총액 기록). */
export interface LocalValueState {
  baseline: ValueBaseline;
  accountTotals: ReadonlyMap<string, number>;
  principal: number;
}

let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function readState(key: string): Promise<unknown> {
  const raw = await accountStorage.readEnvelope(key);
  if (raw === null) return null;
  try {
    return (JSON.parse(raw) as { state?: unknown }).state ?? null;
  } catch {
    return null;
  }
}

async function writeState(key: string, state: unknown): Promise<void> {
  await accountStorage.writeEnvelope(key, JSON.stringify({ state, version: ENVELOPE_VERSION }));
}

const listOf = (state: unknown): unknown =>
  typeof state === "object" && state !== null ? (state as { records?: unknown }).records : [];

async function readRecords(): Promise<LocalValueRecords> {
  return {
    accounts: parseAccountValueRecords(listOf(await readState(ACCOUNT_VALUE_RECORDS_KEY))) ?? [],
    portfolios:
      parsePortfolioValueRecords(listOf(await readState(PORTFOLIO_VALUE_RECORDS_KEY))) ?? [],
    totals: parseTotalValueRecords(listOf(await readState(TOTAL_VALUE_RECORDS_KEY))) ?? [],
  };
}

async function writeRecords(next: LocalValueRecords, previous: LocalValueRecords): Promise<void> {
  if (next.accounts !== previous.accounts) {
    await writeState(ACCOUNT_VALUE_RECORDS_KEY, { records: next.accounts });
  }
  if (next.portfolios !== previous.portfolios) {
    await writeState(PORTFOLIO_VALUE_RECORDS_KEY, { records: next.portfolios });
  }
  if (next.totals !== previous.totals) {
    await writeState(TOTAL_VALUE_RECORDS_KEY, { records: next.totals });
  }
}

async function readBaseline(): Promise<ValueBaseline | null> {
  const state = await readState(VALUE_RECORD_BASELINE_KEY);
  const baseline = (state as { baseline?: unknown } | null)?.baseline;
  return isBaseline(baseline) ? baseline : null;
}

function isBaseline(value: unknown): value is ValueBaseline {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return [v.accounts, v.portfolios, v.completedRebalancings].every(
    (part) => typeof part === "object" && part !== null && !Array.isArray(part)
  );
}

/** 기기에 쌓인 기록 (시간 순). */
export function readLocalValueRecords(): Promise<LocalValueRecords> {
  return exclusive(readRecords);
}

/**
 * 지금 상태를 기록한다. 마지막으로 본 상태가 있으면 바뀐 것을 행동 줄로 쌓고, 지금 상태를 다음 비교의 기준으로 남긴다
 * (처음이면 줄 없이 기준만). `auto` 면 오늘 자동 반영 줄도 지금 값으로 고친다 (앱을 열 때·다시 볼 때).
 *
 * `null` 은 기록 중단 (cloud 모드 — 서버가 쌓는다): 기준을 지워 local 로 돌아왔을 때 cloud 동안 바뀐 것을 이 기기의
 * 줄로 만들지 않는다. 쌓은 행동 줄 수.
 */
export function recordLocalValues(
  state: LocalValueState | null,
  {
    auto = false,
    now = new Date(),
    newId = uuidv7,
  }: { auto?: boolean; now?: Date; newId?: () => string } = {}
): Promise<number> {
  return exclusive(async () => {
    const previous = await readBaseline();
    if (state === null) {
      if (previous !== null) await writeState(VALUE_RECORD_BASELINE_KEY, { baseline: null });
      return 0;
    }

    const { baseline, accountTotals } = state;
    const accountTotal = (id: string) => accountTotals.get(id) ?? 0;
    const portfolioTotal = (id: string) =>
      Object.entries(baseline.accounts)
        .filter(([, account]) => account.portfolioId === id)
        .reduce((sum, [accountId]) => sum + accountTotal(accountId), 0);

    const stored = await readRecords();
    let next = stored;
    let added = 0;
    if (previous !== null) {
      const lines = recordsFromChanges(baselineChanges(previous, baseline), {
        occurredAt: now,
        account: (id) => {
          const account = baseline.accounts[id];
          return account ? { name: account.accountName, portfolioId: account.portfolioId } : null;
        },
        portfolioName: (id) =>
          baseline.portfolios[id]?.name ?? previous.portfolios[id]?.name ?? null,
        accountTotal,
        portfolioTotal,
        newId,
      });
      added = lines.accounts.length + lines.portfolios.length;
      if (lines.accounts.length > 0)
        next = { ...next, accounts: [...next.accounts, ...lines.accounts] };
      if (lines.portfolios.length > 0) {
        next = { ...next, portfolios: [...next.portfolios, ...lines.portfolios] };
      }
    }
    if (auto) {
      next = withAutoLines(next, baseline, accountTotal, portfolioTotal, now);
      next = withTotalLine(next, baseline, accountTotal, state.principal, now);
    }

    await writeRecords(next, stored);
    if (JSON.stringify(previous) !== JSON.stringify(baseline)) {
      await writeState(VALUE_RECORD_BASELINE_KEY, { baseline });
    }
    return added;
  });
}

/** 포트폴리오 하나의 지금 비중 판정 (local 이탈 줄). */
export interface LocalDriftJudgement extends DriftJudgement {
  name: string;
  /** 지금 평가금액 (원) — 줄의 총액. */
  totalValue: number;
  /**
   * 예전 앱이 기기에 둔 이탈 시작 시각 (`portfolio.driftSince`, ISO). 이 포트폴리오에 이탈 줄이 하나도 없을 때 한 번만
   * 그 시각의 “기준 벗어남” 줄로 옮긴다.
   */
  legacyDriftSince: string | null;
}

/**
 * 비중 판정으로 이탈 줄을 쓴다 (local 모드, `nextDriftLine` — 상태가 바뀔 때만). 기록과 같은 줄에 한 번에 하나씩 돌아
 * 같은 이탈을 두 번 쓰지 않는다. 쓴 줄 수.
 */
export function recordLocalDrift(
  judgements: ReadonlyMap<string, LocalDriftJudgement>,
  { now = new Date(), newId = uuidv7 }: { now?: Date; newId?: () => string } = {}
): Promise<number> {
  return exclusive(async () => {
    const stored = await readRecords();
    const lines: PortfolioValueRecord[] = [];
    for (const [portfolioId, judged] of judgements) {
      const own = stored.portfolios.filter((r) => r.portfolioId === portfolioId);
      const line = (kind: "drift_started" | "drift_ended", occurredAt: string) => {
        const record: PortfolioValueRecord = {
          id: newId(),
          portfolioId,
          occurredAt,
          totalValue: judged.totalValue,
          detail: { kind, portfolioName: judged.name },
        };
        own.push(record);
        lines.push(record);
      };
      const hasDriftLine = own.some(
        (r) => r.detail.kind === "drift_started" || r.detail.kind === "drift_ended"
      );
      if (!hasDriftLine && judged.legacyDriftSince !== null) {
        const at = Date.parse(judged.legacyDriftSince);
        if (!Number.isNaN(at) && at <= now.getTime()) {
          line("drift_started", new Date(at).toISOString());
        }
      }
      const kind = nextDriftLine(driftSinceFromRecords(own), judged);
      if (kind !== null) line(kind, now.toISOString());
    }
    if (lines.length === 0) return 0;
    await writeRecords(
      { ...stored, portfolios: [...stored.portfolios, ...lines].sort(compareRecords) },
      stored
    );
    return lines.length;
  });
}

/** 기기 기록으로 계산한 이탈 중인 포트폴리오와 이탈일 (KST 날짜, local 모드). */
export async function readLocalDriftSince(): Promise<Map<string, string>> {
  return driftSinceByPortfolio((await readLocalValueRecords()).portfolios);
}

/** 서버 기록으로 계산한 이탈 중인 포트폴리오와 이탈일 (cloud 모드, `only=drift`). 실패하면 throw. */
export async function fetchServerDriftSince(): Promise<Map<string, string>> {
  const res = await accountFetch("/api/value-records?only=drift", { credentials: "include" });
  if (!res.ok) throw new Error(m.error_value_records_download_failed({ status: res.status }));
  const body = (await res.json()) as { drift?: unknown };
  const rows = parseDriftSince(body.drift ?? []) ?? [];
  return new Map(rows.map((row) => [row.portfolioId, row.driftSince]));
}

/** 오늘 자동 반영 줄을 지금 값으로 (계좌마다 한 줄, 포트폴리오는 0원이 아닐 때만). */
function withAutoLines(
  records: LocalValueRecords,
  baseline: ValueBaseline,
  accountTotal: (id: string) => number,
  portfolioTotal: (id: string) => number,
  now: Date
): LocalValueRecords {
  const today = kstDateString(now);
  const occurredAt = now.toISOString();
  const accountLines: AccountValueRecord[] = Object.entries(baseline.accounts).map(
    ([accountId, account]) => ({
      id: autoRecordId(accountId, today),
      accountId,
      occurredAt,
      totalValue: accountTotal(accountId),
      detail: {
        kind: "auto",
        accountName: account.accountName,
        portfolioName: account.portfolioId
          ? (baseline.portfolios[account.portfolioId]?.name ?? null)
          : null,
      },
    })
  );
  const portfolioIds = Object.keys(baseline.portfolios);
  const portfolioLines: PortfolioValueRecord[] = portfolioIds
    .filter((id) => portfolioTotal(id) !== 0)
    .map((portfolioId) => ({
      id: autoRecordId(portfolioId, today),
      portfolioId,
      occurredAt,
      totalValue: portfolioTotal(portfolioId),
      detail: { kind: "auto", portfolioName: baseline.portfolios[portfolioId]?.name ?? "" },
    }));
  const todayPortfolioIds = new Set(portfolioIds.map((id) => autoRecordId(id, today)));
  return {
    ...records,
    accounts: upsert(records.accounts, accountLines, new Set()),
    portfolios: upsert(records.portfolios, portfolioLines, todayPortfolioIds),
  };
}

/** 오늘 총액 줄을 지금 값으로 (지금은 투자 계좌뿐 — 계좌 총액·투자원금의 합). */
function withTotalLine(
  records: LocalValueRecords,
  baseline: ValueBaseline,
  accountTotal: (id: string) => number,
  principal: number,
  now: Date
): LocalValueRecords {
  const today = kstDateString(now);
  const value = Object.keys(baseline.accounts).reduce((sum, id) => sum + accountTotal(id), 0);
  const line = totalValueRecord(today, now.toISOString(), { investments: { value, principal } });
  return { ...records, totals: mergeTotals(records.totals, [line]) };
}

/** 같은 날짜는 뒤의 줄로 (날짜 순). */
function mergeTotals(
  first: readonly TotalValueRecord[],
  second: readonly TotalValueRecord[]
): TotalValueRecord[] {
  const byDate = new Map<string, TotalValueRecord>();
  for (const r of [...first, ...second]) byDate.set(r.date, r);
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** 같은 id 는 새 줄로 바꾸고(새 시각 자리로), `drop` 의 id 는 지운다. 시간 순. */
function upsert<T extends { id: string; occurredAt: string }>(
  records: readonly T[],
  lines: readonly T[],
  drop: ReadonlySet<string>
): T[] {
  const replaced = new Set([...lines.map((l) => l.id), ...drop]);
  return [...records.filter((r) => !replaced.has(r.id)), ...lines].sort(compareRecords);
}

/** 서버 기록 전부 (cloud → local 모드 전환). 실패하면 throw. */
export async function fetchServerValueRecords(): Promise<LocalValueRecords> {
  const res = await accountFetch("/api/value-records", { credentials: "include" });
  if (!res.ok) throw new Error(m.error_value_records_download_failed({ status: res.status }));
  const body = (await res.json()) as { accounts?: unknown; portfolios?: unknown; totals?: unknown };
  return {
    accounts: parseAccountValueRecords(body.accounts ?? []) ?? [],
    portfolios: parsePortfolioValueRecords(body.portfolios ?? []) ?? [],
    totals: parseTotalValueRecords(body.totals ?? []) ?? [],
  };
}

/** 서버 계좌 기록 일부 (cloud 의 계좌 "기록" 탭·그달 기록·계좌 홈 "월별 내역"). 시간 순. 실패하면 throw. */
export function fetchServerAccountValueRecords(
  range: AppValueRecordsRange
): Promise<AccountValueRecord[]> {
  return fetchRecords(valueRecordsQuery({ ...range, only: "accounts" }), (body) =>
    parseAccountValueRecords(body.accounts ?? [])
  );
}

/** 서버 포트폴리오 기록 일부 (cloud 의 포트폴리오 "기록" 탭·그달 기록). 시간 순. 실패하면 throw. */
export function fetchServerPortfolioValueRecords(
  range: AppValueRecordsRange
): Promise<PortfolioValueRecord[]> {
  return fetchRecords(valueRecordsQuery({ ...range, only: "portfolios" }), (body) =>
    parsePortfolioValueRecords(body.portfolios ?? [])
  );
}

/** 서버 총액 기록 일부 (cloud 의 총 평가금액 화면·그달 총액 — 계좌·포트폴리오 기록은 받지 않는다). 날짜 순. 실패하면 throw. */
export function fetchServerTotalValueRecords(
  range: TotalValueRecordsRange
): Promise<TotalValueRecord[]> {
  return fetchRecords(totalValueRecordsQuery({ only: "totals", ...range }), (body) =>
    parseTotalValueRecords(body.totals ?? [])
  );
}

async function fetchRecords<T>(
  query: string,
  read: (body: { accounts?: unknown; portfolios?: unknown; totals?: unknown }) => T[] | null
): Promise<T[]> {
  const res = await accountFetch(`/api/value-records?${query}`, { credentials: "include" });
  if (!res.ok) throw new Error(m.error_value_records_download_failed({ status: res.status }));
  return read(await res.json()) ?? [];
}

/** 기기에 쌓인 총액 기록 (날짜 순). */
export async function readLocalTotalValueRecords(): Promise<TotalValueRecord[]> {
  return (await readLocalValueRecords()).totals;
}

/** local → cloud: 기기 기록을 서버에 올린다 (같은 id·같은 날짜는 한 줄, 기기 우선). 실패하면 throw. */
export function uploadValueRecords(): Promise<void> {
  return exclusive(async () => {
    const { accounts, portfolios, totals } = await readRecords();
    const rounds = Math.max(accounts.length, portfolios.length, totals.length);
    for (let i = 0; i < rounds; i += RECORDS_PER_REQUEST) {
      const res = await accountFetch("/api/value-records", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          accounts: accounts.slice(i, i + RECORDS_PER_REQUEST),
          portfolios: portfolios.slice(i, i + RECORDS_PER_REQUEST),
          totals: totals.slice(i, i + RECORDS_PER_REQUEST),
        }),
      });
      if (!res.ok) throw new Error(m.error_value_records_upload_failed({ status: res.status }));
    }
  });
}

/** cloud → local: 서버 기록을 기기 기록과 합친다 (같은 id·같은 날짜는 하나 — 기기 우선, 시간 순). 실패하면 throw. */
export function downloadValueRecords(): Promise<void> {
  return exclusive(async () => {
    const incoming = await fetchServerValueRecords();
    const stored = await readRecords();
    await writeRecords(
      {
        accounts: merge(incoming.accounts, stored.accounts),
        portfolios: merge(incoming.portfolios, stored.portfolios),
        totals: mergeTotals(incoming.totals, stored.totals),
      },
      { accounts: [], portfolios: [], totals: [] }
    );
  });
}

function merge<T extends { id: string; occurredAt: string }>(
  incoming: readonly T[],
  stored: readonly T[]
): T[] {
  const byId = new Map<string, T>();
  for (const r of [...incoming, ...stored]) byId.set(r.id, r);
  return [...byId.values()].sort(compareRecords);
}
