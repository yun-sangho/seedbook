import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { snapshotPriceKey } from "@seedbook/domain/account-snapshot-values";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";
import {
  type AccountSnapshotPayload,
  parseSnapshotPayloads,
} from "@seedbook/domain/v1/account-snapshot-record";
import {
  ACCOUNT_SNAPSHOT_FILLED_STORAGE_KEY,
  ACCOUNT_SNAPSHOT_STORAGE_KEY,
  type AccountValueSnapshot,
  addDays,
  appendHoldingsEntry,
  computeMissingSnapshots,
  type DailyClose,
  type DateRange,
  earlierDate,
  fillRange,
  HOLDINGS_HISTORY_STORAGE_KEY,
  type HoldingsByAccount,
  type HoldingsEntry,
  mergeSnapshots,
  recordingDays,
  type StockSymbol,
  symbolsInRange,
} from "./account-value-history";

/**
 * local 모드 계좌 총액 기록의 기기 저장과 채우기 (`account-value-history.ts` 의 계산을 쓴다).
 * 계정 데이터라 `accountStorage` 를 거친다 (브라우저 localStorage, 앱은 SQLite 표). 보유 내역
 * 기록·채우기·모드 전환이 같은 envelope 를 읽고 고쳐 쓰므로 한 번에 하나씩 돈다.
 */

const ENVELOPE_VERSION = 1;

/** `/api/stocks/price-history` 한 요청의 종목 수·일수. 서버 상한(200종목·366일)보다 작게. */
const PRICE_ITEMS_PER_REQUEST = 100;
const PRICE_DAYS_PER_REQUEST = 180;
/** `/api/account-snapshots` 한 요청의 기록 수. 서버 상한(1000)보다 작게. */
const SNAPSHOTS_PER_REQUEST = 500;

let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

/** 오늘의 KST 날짜. */
export function kstToday(now: Date = new Date()): string {
  return kstDateString(now);
}

/** envelope `{ state: { [field]: list } }` 의 목록 (포트폴리오 기록도 같은 모양으로 쓴다). */
export async function readEnvelopeList(key: string, field: string): Promise<unknown[]> {
  const raw = await accountStorage.readEnvelope(key);
  if (raw === null) return [];
  try {
    const list = (JSON.parse(raw) as { state?: Record<string, unknown> }).state?.[field];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function writeEnvelopeList(
  key: string,
  field: string,
  list: unknown[]
): Promise<void> {
  await accountStorage.writeEnvelope(
    key,
    JSON.stringify({ state: { [field]: list }, version: ENVELOPE_VERSION })
  );
}

/** 채우기를 마친 마지막 날 (`fillRange` 의 `filledThrough`). 없으면(예전 기기) null. */
export async function readFilledThrough(key: string): Promise<string | null> {
  const raw = await accountStorage.readEnvelope(key);
  if (raw === null) return null;
  try {
    const date = (JSON.parse(raw) as { state?: { date?: unknown } }).state?.date;
    return typeof date === "string" ? date : null;
  } catch {
    return null;
  }
}

export async function writeFilledThrough(key: string, date: string): Promise<void> {
  await accountStorage.writeEnvelope(
    key,
    JSON.stringify({ state: { date }, version: ENVELOPE_VERSION })
  );
}

/**
 * `days` 의 기록을 `computed` 로 바꾼 목록 — 그 날 계산에 없는 옛 기록(그사이 지운 계좌, 0원이 된 포트폴리오)은 뺀다.
 * 포트폴리오 기록도 같이 쓴다.
 */
export function replaceDays<S extends { date: string }>(
  existing: readonly S[],
  computed: readonly S[],
  days: readonly string[],
  merge: (preferred: readonly S[], other: readonly S[]) => S[]
): S[] {
  const replaced = new Set(days);
  return merge(
    computed,
    existing.filter((s) => !replaced.has(s.date))
  );
}

export async function readHoldingsHistory(): Promise<HoldingsEntry[]> {
  return (await readEnvelopeList(HOLDINGS_HISTORY_STORAGE_KEY, "entries")) as HoldingsEntry[];
}

export async function readAccountSnapshots(): Promise<AccountValueSnapshot[]> {
  return (
    parseSnapshotPayloads(await readEnvelopeList(ACCOUNT_SNAPSHOT_STORAGE_KEY, "snapshots")) ?? []
  );
}

const writeAccountSnapshots = (snapshots: AccountValueSnapshot[]) =>
  writeEnvelopeList(ACCOUNT_SNAPSHOT_STORAGE_KEY, "snapshots", snapshots);

/**
 * 지금 보유 내역을 이력에 남긴다 (`null` 이면 기록 중단). 마지막 항목과 같으면 쓰지 않는다.
 * 기록했으면 true.
 */
export function recordHoldings(
  accounts: HoldingsByAccount | null,
  today: string = kstToday()
): Promise<boolean> {
  return exclusive(async () => {
    const next = appendHoldingsEntry(await readHoldingsHistory(), accounts, today);
    if (next === null) return false;
    await writeEnvelopeList(HOLDINGS_HISTORY_STORAGE_KEY, "entries", next);
    return true;
  });
}

export type FetchDailyCloses = (
  symbols: StockSymbol[],
  range: DateRange
) => Promise<Map<string, DailyClose[]>>;

/**
 * 마지막으로 채운 날 다음 날부터 어제까지를 그 날의 마지막 보유 내역 × 그 날 종가로 채운다 — 금액을 바꿔 남긴 날의
 * 기록도 그날 마지막 값으로 바꾼다. 채운 기록 수. 종가를 받지 못하면 throw — 아무것도 쓰지 않고 다음에 다시 채운다.
 */
export function fillMissingSnapshots({
  today = kstToday(),
  fetchCloses = fetchDailyCloses,
}: {
  today?: string;
  fetchCloses?: FetchDailyCloses;
} = {}): Promise<number> {
  return exclusive(async () => {
    const entries = await readHoldingsHistory();
    if (entries.length === 0) return 0;
    const existing = await readAccountSnapshots();
    const filledThrough = await readFilledThrough(ACCOUNT_SNAPSHOT_FILLED_STORAGE_KEY);
    const range = fillRange(entries, existing, today, filledThrough);
    let added = 0;
    if (range) {
      const computed = await valueDays(entries, range, fetchCloses);
      const days = recordingDays(entries, range, (e) => e.accounts !== null);
      if (days.length > 0) {
        await writeAccountSnapshots(replaceDays(existing, computed, days, mergeSnapshots));
      }
      added = computed.length;
    }
    const yesterday = addDays(today, -1);
    if (filledThrough === null || filledThrough < yesterday) {
      await writeFilledThrough(ACCOUNT_SNAPSHOT_FILLED_STORAGE_KEY, yesterday);
    }
    return added;
  });
}

/**
 * 금액을 바꾼 뒤 — 오늘 기록을 지금 보유 내역(이력의 오늘 항목) × 지금까지의 마지막 종가로 남긴다 (덮어쓴다). 기록
 * 중단(cloud 모드) 중이면 쓰지 않는다. 다음 날 채우기가 그날 마지막 값으로 다시 계산한다. 남긴 기록 수. 종가를 받지
 * 못하면 throw.
 */
export function recordTodaySnapshots({
  today = kstToday(),
  fetchCloses = fetchDailyCloses,
}: {
  today?: string;
  fetchCloses?: FetchDailyCloses;
} = {}): Promise<number> {
  return exclusive(async () => {
    const entries = await readHoldingsHistory();
    const range = { from: today, to: today };
    const days = recordingDays(entries, range, (e) => e.accounts !== null);
    if (days.length === 0) return 0;
    const computed = await valueDays(entries, range, fetchCloses);
    await writeAccountSnapshots(
      replaceDays(await readAccountSnapshots(), computed, days, mergeSnapshots)
    );
    return computed.length;
  });
}

async function valueDays(
  entries: HoldingsEntry[],
  range: DateRange,
  fetchCloses: FetchDailyCloses
): Promise<AccountValueSnapshot[]> {
  const symbols = symbolsInRange(entries, range);
  const prices = symbols.length > 0 ? await fetchCloses(symbols, range) : new Map();
  return computeMissingSnapshots(entries, range, prices);
}

/** 종목별 종가 (범위 전 마지막 종가 포함, 날짜 오름차순). 종목·기간을 나눠 받아 합친다. */
export async function fetchDailyCloses(
  symbols: StockSymbol[],
  range: DateRange
): Promise<Map<string, DailyClose[]>> {
  const byDate = new Map<string, Map<string, number>>();
  for (let from = range.from; from <= range.to; from = addDays(from, PRICE_DAYS_PER_REQUEST)) {
    const to = earlierDate(addDays(from, PRICE_DAYS_PER_REQUEST - 1), range.to);
    for (let i = 0; i < symbols.length; i += PRICE_ITEMS_PER_REQUEST) {
      const res = await accountFetch("/api/stocks/price-history", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: symbols.slice(i, i + PRICE_ITEMS_PER_REQUEST), from, to }),
      });
      if (!res.ok) throw new Error(m.error_price_history_failed({ status: res.status }));
      const body = (await res.json()) as {
        prices?: Array<{ market: string; ticker: string; closes: DailyClose[] }>;
      };
      for (const { market, ticker, closes } of body.prices ?? []) {
        const key = snapshotPriceKey(market, ticker);
        const series = byDate.get(key) ?? new Map<string, number>();
        for (const c of closes) series.set(c.date, c.close);
        byDate.set(key, series);
      }
    }
  }
  const result = new Map<string, DailyClose[]>();
  for (const [key, series] of byDate) {
    result.set(
      key,
      [...series]
        .map(([date, close]) => ({ date, close }))
        .sort((a, b) => (a.date < b.date ? -1 : 1))
    );
  }
  return result;
}

/** local → cloud: 기기 기록을 서버에 올린다 (같은 계좌·날짜는 기기 우선). 실패하면 throw. */
export function uploadAccountSnapshots(): Promise<void> {
  return exclusive(async () => {
    const snapshots = await readAccountSnapshots();
    for (let i = 0; i < snapshots.length; i += SNAPSHOTS_PER_REQUEST) {
      const res = await accountFetch("/api/account-snapshots", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ snapshots: snapshots.slice(i, i + SNAPSHOTS_PER_REQUEST) }),
      });
      if (!res.ok) throw new Error(m.error_snapshot_upload_failed({ status: res.status }));
    }
  });
}

/** cloud → local: 서버 기록을 기기 기록과 합친다 (같은 계좌·날짜는 기기 우선). 실패하면 throw. */
export function downloadAccountSnapshots(): Promise<void> {
  return exclusive(async () => {
    const res = await accountFetch("/api/account-snapshots", { credentials: "include" });
    if (!res.ok) throw new Error(m.error_snapshot_download_failed({ status: res.status }));
    const body = (await res.json()) as { snapshots?: unknown };
    const incoming: AccountSnapshotPayload[] = parseSnapshotPayloads(body.snapshots) ?? [];
    if (incoming.length === 0) return;
    await writeAccountSnapshots(mergeSnapshots(await readAccountSnapshots(), incoming));
  });
}
