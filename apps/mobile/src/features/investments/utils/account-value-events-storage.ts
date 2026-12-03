import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { uuidv7 } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import {
  type AccountValueEventPayload,
  parseValueEventPayloads,
} from "@seedbook/domain/v1/account-value-event-record";
import {
  diffBaselines,
  VALUE_EVENT_BASELINE_STORAGE_KEY,
  VALUE_EVENT_STORAGE_KEY,
  type ValueBaseline,
} from "./account-value-events";
import {
  kstToday,
  readAccountSnapshots,
  readEnvelopeList,
  writeEnvelopeList,
} from "./account-value-history-storage";

/**
 * local 모드 변경 이벤트의 기기 저장 (`account-value-events.ts` 의 비교를 쓴다). 계정 데이터라 `accountStorage` 를
 * 거친다 (브라우저 localStorage, 앱은 `device_kv`). 이벤트·기준 상태를 같이 고쳐 쓰므로 한 번에 하나씩 돈다.
 */

const ENVELOPE_VERSION = 1;
/** `/api/account-value-events` 한 요청의 이벤트 수. 서버 상한(1000)보다 작게. */
const EVENTS_PER_REQUEST = 500;

let queue: Promise<unknown> = Promise.resolve();

function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

export async function readValueEvents(): Promise<AccountValueEventPayload[]> {
  return parseValueEventPayloads(await readEnvelopeList(VALUE_EVENT_STORAGE_KEY, "events")) ?? [];
}

const writeValueEvents = (events: AccountValueEventPayload[]) =>
  writeEnvelopeList(VALUE_EVENT_STORAGE_KEY, "events", events);

async function readBaseline(): Promise<ValueBaseline | null> {
  const raw = await accountStorage.readEnvelope(VALUE_EVENT_BASELINE_STORAGE_KEY);
  if (raw === null) return null;
  try {
    const baseline = (JSON.parse(raw) as { state?: { baseline?: unknown } }).state?.baseline;
    return typeof baseline === "object" && baseline !== null ? (baseline as ValueBaseline) : null;
  } catch {
    return null;
  }
}

async function writeBaseline(baseline: ValueBaseline | null): Promise<void> {
  await accountStorage.writeEnvelope(
    VALUE_EVENT_BASELINE_STORAGE_KEY,
    JSON.stringify({ state: { baseline }, version: ENVELOPE_VERSION })
  );
}

/**
 * 지금 계좌 상태를 마지막으로 본 상태와 비교해 바뀐 것을 이벤트로 쌓고, 지금 상태를 다음 비교의 기준으로 남긴다.
 * `null` 은 기록 중단 (cloud 모드 — 서버가 쌓는다) — 기준을 지워 local 로 돌아왔을 때 cloud 동안 바뀐 것을 이 기기의
 * 이벤트로 만들지 않는다. 기준이 없으면(처음·cloud 에서 돌아옴) 이벤트 없이 기준만 남긴다. 총액은 오늘 계좌 기록
 * (`recordTodaySnapshots` 가 먼저 남긴다). 쌓은 이벤트 수.
 */
export function recordValueEvents(
  baseline: ValueBaseline | null,
  { now = new Date(), newId = uuidv7 }: { now?: Date; newId?: () => string } = {}
): Promise<number> {
  return exclusive(async () => {
    const previous = await readBaseline();
    if (baseline === null) {
      if (previous !== null) await writeBaseline(null);
      return 0;
    }
    let added: AccountValueEventPayload[] = [];
    if (previous !== null) {
      const date = kstToday(now);
      const totals = new Map(
        (await readAccountSnapshots())
          .filter((s) => s.date === date)
          .map((s) => [s.accountId, s.totalValue])
      );
      added = diffBaselines(previous, baseline, {
        date,
        occurredAt: now,
        totalOf: (accountId) => totals.get(accountId) ?? null,
        newId,
      });
    }
    if (added.length > 0) await writeValueEvents([...(await readValueEvents()), ...added]);
    if (JSON.stringify(previous) !== JSON.stringify(baseline)) await writeBaseline(baseline);
    return added.length;
  });
}

/** local → cloud: 기기 이벤트를 서버에 올린다 (같은 id 는 한 번). 실패하면 throw. */
export function uploadValueEvents(): Promise<void> {
  return exclusive(async () => {
    const events = await readValueEvents();
    for (let i = 0; i < events.length; i += EVENTS_PER_REQUEST) {
      const res = await accountFetch("/api/account-value-events", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ events: events.slice(i, i + EVENTS_PER_REQUEST) }),
      });
      if (!res.ok) throw new Error(m.error_value_event_upload_failed({ status: res.status }));
    }
  });
}

/** cloud → local: 서버 이벤트를 기기 이벤트와 합친다 (같은 id 는 하나, 일어난 순). 실패하면 throw. */
export function downloadValueEvents(): Promise<void> {
  return exclusive(async () => {
    const res = await accountFetch("/api/account-value-events", { credentials: "include" });
    if (!res.ok) throw new Error(m.error_value_event_download_failed({ status: res.status }));
    const body = (await res.json()) as { events?: unknown };
    const incoming = parseValueEventPayloads(body.events) ?? [];
    if (incoming.length === 0) return;
    const merged = new Map<string, AccountValueEventPayload>();
    for (const e of [...incoming, ...(await readValueEvents())]) merged.set(e.id, e);
    await writeValueEvents(
      [...merged.values()].sort(
        (a, b) => compare(a.occurredAt, b.occurredAt) || compare(a.id, b.id)
      )
    );
  });
}

/** 바이트 순 비교 (서버의 `occurredAt`·`id` 정렬과 같다). */
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
