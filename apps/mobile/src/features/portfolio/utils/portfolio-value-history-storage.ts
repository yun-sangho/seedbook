import {
  addDays,
  type DateRange,
  fillRange,
  recordingDays,
} from "@mobile/features/investments/utils/account-value-history";
import {
  kstToday,
  readAccountSnapshots,
  readEnvelopeList,
  readFilledThrough,
  replaceDays,
  writeEnvelopeList,
  writeFilledThrough,
} from "@mobile/features/investments/utils/account-value-history-storage";
import { accountFetch } from "@mobile/lib/account-storage";
import { m } from "@seedbook/domain/copy";
import { parsePortfolioSnapshotPayloads } from "@seedbook/domain/v1/portfolio-snapshot-record";
import {
  appendLinksEntry,
  computeMissingPortfolioSnapshots,
  mergePortfolioSnapshots,
  PORTFOLIO_LINKS_HISTORY_STORAGE_KEY,
  PORTFOLIO_SNAPSHOT_FILLED_STORAGE_KEY,
  PORTFOLIO_SNAPSHOT_STORAGE_KEY,
  type PortfolioLinks,
  type PortfolioLinksEntry,
  type PortfolioValueSnapshot,
} from "./portfolio-value-history";

/**
 * local 모드 포트폴리오 총액 기록의 기기 저장과 채우기 (`portfolio-value-history.ts` 의 계산을 쓴다). 계좌 기록
 * (`account-value-history-storage.ts`)과 같은 길 — `accountStorage` envelope 이고, 연결 기록·채우기·모드 전환이
 * 같은 envelope 를 고쳐 쓰므로 한 번에 하나씩 돈다. 채우기는 계좌 기록을 읽으니 계좌 채우기 뒤에 부른다.
 */

/** `/api/portfolio-snapshots` 한 요청의 기록 수. 서버 상한(1000)보다 작게. */
const SNAPSHOTS_PER_REQUEST = 500;

let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

export async function readPortfolioLinksHistory(): Promise<PortfolioLinksEntry[]> {
  return (await readEnvelopeList(
    PORTFOLIO_LINKS_HISTORY_STORAGE_KEY,
    "entries"
  )) as PortfolioLinksEntry[];
}

export async function readPortfolioSnapshots(): Promise<PortfolioValueSnapshot[]> {
  return (
    parsePortfolioSnapshotPayloads(
      await readEnvelopeList(PORTFOLIO_SNAPSHOT_STORAGE_KEY, "snapshots")
    ) ?? []
  );
}

const writePortfolioSnapshots = (snapshots: PortfolioValueSnapshot[]) =>
  writeEnvelopeList(PORTFOLIO_SNAPSHOT_STORAGE_KEY, "snapshots", snapshots);

/** 지금 연결을 이력에 남긴다 (`null` 이면 기록 중단). 마지막 항목과 같으면 쓰지 않는다. 기록했으면 true. */
export function recordPortfolioLinks(
  portfolios: PortfolioLinks | null,
  today: string = kstToday()
): Promise<boolean> {
  return exclusive(async () => {
    const next = appendLinksEntry(await readPortfolioLinksHistory(), portfolios, today);
    if (next === null) return false;
    await writeEnvelopeList(PORTFOLIO_LINKS_HISTORY_STORAGE_KEY, "entries", next);
    return true;
  });
}

/**
 * 마지막으로 채운 날 다음 날부터 어제까지를 그날 연결된 계좌들의 기록을 더해 채운다 — 금액을 바꿔 남긴 날도 그날 계좌
 * 기록(계좌 채우기가 그날 마지막 값으로 바꿨다)으로 다시 계산한다. 총액 0원인 날은 남기지 않는다. 채운 기록 수.
 */
export function fillMissingPortfolioSnapshots({
  today = kstToday(),
}: {
  today?: string;
} = {}): Promise<number> {
  return exclusive(async () => {
    const entries = await readPortfolioLinksHistory();
    if (entries.length === 0) return 0;
    const existing = await readPortfolioSnapshots();
    const filledThrough = await readFilledThrough(PORTFOLIO_SNAPSHOT_FILLED_STORAGE_KEY);
    const range = fillRange(entries, existing, today, filledThrough);
    const added = range ? await sumDays(entries, range, existing) : 0;
    const yesterday = addDays(today, -1);
    if (filledThrough === null || filledThrough < yesterday) {
      await writeFilledThrough(PORTFOLIO_SNAPSHOT_FILLED_STORAGE_KEY, yesterday);
    }
    return added;
  });
}

/**
 * 금액을 바꾼 뒤 — 오늘 기록을 지금 연결(이력의 오늘 항목)된 계좌들의 오늘 기록(`recordTodaySnapshots` 가 먼저 남긴다)
 * 합으로 남긴다. 0원이면 오늘 기록을 지운다. 기록 중단(cloud 모드) 중이면 쓰지 않는다. 남긴 기록 수.
 */
export function recordTodayPortfolioSnapshots({
  today = kstToday(),
}: {
  today?: string;
} = {}): Promise<number> {
  return exclusive(async () => {
    const entries = await readPortfolioLinksHistory();
    return sumDays(entries, { from: today, to: today }, await readPortfolioSnapshots());
  });
}

/** `range` 에서 연결이 기록 중인 날의 기록을 다시 계산해 바꾼다. 남긴 기록 수. */
async function sumDays(
  entries: PortfolioLinksEntry[],
  range: DateRange,
  existing: PortfolioValueSnapshot[]
): Promise<number> {
  const days = recordingDays(entries, range, (e) => e.portfolios !== null);
  if (days.length === 0) return 0;
  const computed = computeMissingPortfolioSnapshots(entries, range, await readAccountSnapshots());
  await writePortfolioSnapshots(replaceDays(existing, computed, days, mergePortfolioSnapshots));
  return computed.length;
}

/** local → cloud: 기기 기록을 서버에 올린다 (같은 포트폴리오·날짜는 기기 우선). 실패하면 throw. */
export function uploadPortfolioSnapshots(): Promise<void> {
  return exclusive(async () => {
    const snapshots = await readPortfolioSnapshots();
    for (let i = 0; i < snapshots.length; i += SNAPSHOTS_PER_REQUEST) {
      const res = await accountFetch("/api/portfolio-snapshots", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ snapshots: snapshots.slice(i, i + SNAPSHOTS_PER_REQUEST) }),
      });
      if (!res.ok)
        throw new Error(m.error_portfolio_snapshot_upload_failed({ status: res.status }));
    }
  });
}

/** cloud → local: 서버 기록을 기기 기록과 합친다 (같은 포트폴리오·날짜는 기기 우선). 실패하면 throw. */
export function downloadPortfolioSnapshots(): Promise<void> {
  return exclusive(async () => {
    const incoming = await fetchServerPortfolioSnapshots();
    if (incoming.length === 0) return;
    await writePortfolioSnapshots(
      mergePortfolioSnapshots(await readPortfolioSnapshots(), incoming)
    );
  });
}

/** 서버 기록 전부 (cloud 모드 "기록" 탭·cloud → local). 실패하면 throw. */
export async function fetchServerPortfolioSnapshots(): Promise<PortfolioValueSnapshot[]> {
  const res = await accountFetch("/api/portfolio-snapshots", { credentials: "include" });
  if (!res.ok) throw new Error(m.error_portfolio_snapshot_download_failed({ status: res.status }));
  const body = (await res.json()) as { snapshots?: unknown };
  return parsePortfolioSnapshotPayloads(body.snapshots) ?? [];
}
