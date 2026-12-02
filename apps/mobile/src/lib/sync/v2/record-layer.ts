import { SCHEMA_VERSION } from "@seedbook/domain";
import { planStoreChanges, type RecordChange } from "./changes";
import {
  type DeviceRecordStore,
  type KeyValue,
  SYNC_STATE_KEY,
  type SyncStateUpdate,
} from "./device-record-store";
import { withLegacyGoals } from "./legacy-goals";
import type { RecordMap } from "./records";
import {
  DEVICE_SCHEMA_KEY,
  deviceNeedsUpgrade,
  deviceSchemaVersion,
  planRecordUpgrade,
  upgradeSyncState,
} from "./schema-upgrade";
import {
  composeEnvelope,
  decomposeStore,
  envelopeState,
  RECORD_STORE_KEYS,
  type RecordStoreKey,
  STORE_SHAPES,
  storeOfType,
} from "./store-records";
import {
  emptySyncState,
  type QuarantineNote,
  recordLocalChanges,
  type SyncState,
} from "./sync-state";

/**
 * 화면 store ↔ 기기 레코드 ↔ 동기화 상태를 잇는 층. 저장소 모드·플랫폼과 상관없이 같은 길이다:
 *
 *   store 저장 → decompose → 바뀐 레코드만 기기에 (패치) → (cloud) 실제로 바뀐 것을 outbox 에
 *   pull·push 결과 → 기기 레코드 → 바뀐 store 를 다시 읽게 알림
 *
 * 기기 레코드와 동기화 상태를 읽고 쓰는 일은 모두 잠금 하나 안에서 차례로 한다 (앱 SQLite 는 비동기라
 * 저장과 pull 반영이 섞이면 서로의 결과를 덮는다). 동기화 상태(outbox·섀도·커서)는 기기 레코드 저장소에
 * 두고 레코드와 **같은 쓰기**로 저장한다 — 레코드만 저장되고 앱이 죽으면 그 편집은 outbox 에 다시 들어갈
 * 길이 없다 (다음 저장은 store ↔ 레코드 차이가 없어 아무것도 기록하지 않는다).
 */

export { SYNC_STATE_KEY };
export const QUARANTINE_KEY = "seedbook.sync.v2.quarantine";
/** 읽지 못한 동기화 상태의 원본 (처음 것만 둔다). */
export const UNREADABLE_SYNC_STATE_KEY = `${SYNC_STATE_KEY}.unreadable`;
/** 격리 기록은 진단용이라 최근 것만 둔다. */
const MAX_QUARANTINE = 100;

export interface RecordLayerDeps {
  /** 계정 자리의 기기 레코드 저장소. */
  store: () => DeviceRecordStore;
  /** 계정 자리의 작은 값 (저장 틀 버전·격리 기록). */
  kv: KeyValue;
  isCloud: () => boolean;
  now?: () => string;
}

interface QuarantineLog {
  entries: QuarantineNote[];
  /** 사용자가 저장 위치 화면에서 본 시각 — 그 뒤 생긴 격리만 홈에 알린다. */
  seenAt: string | null;
}

export type RecordLayer = ReturnType<typeof createRecordLayer>;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isSyncState(value: unknown): value is SyncState {
  return isObject(value) && value.v === 2 && isObject(value.outbox) && isObject(value.shadow);
}

export function createRecordLayer(deps: RecordLayerDeps) {
  const now = deps.now ?? (() => new Date().toISOString());
  let chain: Promise<unknown> = Promise.resolve();
  /** 저장소 모드를 cloud 로 바꾸는 중 — 모드는 아직 local 이어도 편집을 outbox 에 기록한다. */
  let cloudOverride = false;
  const isCloud = () => cloudOverride || deps.isCloud();
  const pendingLinks = new Map<string, string | null>();
  const localListeners = new Set<() => void>();
  const remoteListeners = new Set<(stores: RecordStoreKey[]) => void>();
  const quarantineListeners = new Set<() => void>();

  /**
   * 차례로 실행한다. 앞 작업이 실패해도 다음 작업은 돈다. 실행 전에 이 계정 자리의 기기 레코드를 지금 스키마
   * 버전으로 올린다 (`schema-upgrade.ts`, 자리마다 한 번).
   */
  function withLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = chain.then(
      () => ensureUpgraded().then(fn),
      () => ensureUpgraded().then(fn)
    );
    chain = run.catch(() => undefined);
    return run;
  }

  async function ensureUpgraded(): Promise<void> {
    const from = deviceSchemaVersion(deps.kv.getItem(DEVICE_SCHEMA_KEY));
    if (!deviceNeedsUpgrade(from)) return;
    const store = deps.store();
    const changes = planRecordUpgrade(await store.loadForUpgrade(), from);
    if (changes.length > 0) {
      const state = loadState();
      const { quarantined } = await store.apply(changes, (after) => {
        const next = upgradeSyncState(state, from, after);
        return next === state ? undefined : JSON.stringify(next);
      });
      addQuarantine(quarantined);
    }
    deps.kv.setItem(DEVICE_SCHEMA_KEY, String(SCHEMA_VERSION));
  }

  /**
   * 동기화 상태. 읽을 수 없거나(깨짐) 없으면 새로 시작하되 `recover` 로 표시한다 — 보내지 못한 변경이 있었는지
   * 모르니 다음 전체 pull 이 기기 레코드를 서버 값으로 덮지 않고, 서버 값과 다른 필드로 outbox 를 다시 만든다.
   * 깨진 원본은 지우지 않고 옆 키에 남긴다 (진단·복구용).
   */
  function loadState(): SyncState {
    let raw: string | null = null;
    try {
      raw = deps.store().readSyncState();
      const parsed = raw ? (JSON.parse(raw) as SyncState) : null;
      if (isSyncState(parsed)) return parsed;
    } catch {
      // 아래에서 원본을 남긴다.
    }
    if (raw !== null) keepUnreadableState(raw);
    return { ...emptySyncState(now()), recover: true };
  }

  function keepUnreadableState(raw: string) {
    try {
      if (deps.kv.getItem(UNREADABLE_SYNC_STATE_KEY) !== null) return;
      deps.kv.setItem(UNREADABLE_SYNC_STATE_KEY, raw);
      // copy-ignore: 로그 (console.warn)
      console.warn(`[sync] 동기화 상태를 읽지 못해 ${UNREADABLE_SYNC_STATE_KEY} 에 남겼다`);
    } catch {
      // 남기지 못해도 동기화는 계속한다 (기기 레코드는 그대로다).
    }
  }

  /** 동기화 상태만 저장한다 (레코드 변경 없이). */
  async function writeState(update: SyncStateUpdate) {
    await deps.store().apply([], update);
  }

  function readQuarantine(): QuarantineLog {
    try {
      const raw = deps.kv.getItem(QUARANTINE_KEY);
      const parsed = raw ? (JSON.parse(raw) as QuarantineLog) : null;
      if (parsed && Array.isArray(parsed.entries)) return parsed;
    } catch {
      // 진단용 기록이라 읽지 못하면 새로 시작한다.
    }
    return { entries: [], seenAt: null };
  }

  function addQuarantine(notes: Omit<QuarantineNote, "at">[]) {
    if (notes.length === 0) return;
    const at = now();
    const log = readQuarantine();
    const entries = [...log.entries, ...notes.map((n) => ({ ...n, at }))].slice(-MAX_QUARANTINE);
    try {
      deps.kv.setItem(QUARANTINE_KEY, JSON.stringify({ ...log, entries }));
    } catch {
      // 기록 실패는 동기화를 막지 않는다.
    }
    // 값은 남기지 않는다 (진단 로그는 건수·코드만).
    console.warn(
      // copy-ignore: 로그 (console.warn)
      "[sync] 저장·전송하지 못한 값을 격리했다",
      notes.map((n) => `${n.type}.${n.field}:${n.code}`)
    );
    quarantineListeners.forEach((listener) => listener());
  }

  function storesOf(changes: RecordChange[]): RecordStoreKey[] {
    const keys = new Set<RecordStoreKey>();
    for (const change of changes) {
      const key = storeOfType(change.type);
      if (key) keys.add(key);
    }
    return [...keys];
  }

  return {
    withLock,
    loadState,
    /** 지금까지 들어온 저장·반영이 모두 끝날 때까지 기다린다. */
    idle: () => withLock(async () => undefined),

    /** store 의 persist envelope (레코드에서 만든다). 저장한 적이 없으면 null. */
    readStore(key: RecordStoreKey): Promise<string | null> {
      return withLock(async () => {
        const store = deps.store();
        const types = STORE_SHAPES[key].types;
        if (!(await store.everStored(types))) return null;
        return composeEnvelope(key, await store.load());
      });
    },

    /** 이 기기에 자산 store 를 한 번이라도 저장했는가 (지금은 비어 있어도). */
    hasStoredAnyStore(): Promise<boolean> {
      return withLock(async () =>
        deps.store().everStored(RECORD_STORE_KEYS.flatMap((key) => STORE_SHAPES[key].types))
      );
    },

    /** store 의 persist envelope 를 레코드로 저장한다 (cloud 면 바뀐 것을 outbox 에). */
    saveStore(key: RecordStoreKey, envelope: string): Promise<void> {
      return withLock(async () => {
        const state = envelopeState(envelope);
        if (!state) return;
        const store = deps.store();
        const before = await store.load();
        const plan = decomposeStore(key, state, before);
        if (!plan) return;
        addQuarantine(
          plan.invalid.map((item) => ({
            type: item.type,
            id: item.id,
            field: "*",
            code: "invalid",
            value: item.value,
          }))
        );
        const changes = planStoreChanges(key, plan, before, pendingLinks);
        if (changes.length === 0) return;
        await commitLocal(store, before, changes);
      });
    },

    /**
     * 지금 기기 레코드로 변경을 계산해 저장한다 (백업 불러오기 등). cloud 면 outbox 에 기록한다.
     */
    commit(plan: (current: RecordMap) => RecordChange[]): Promise<void> {
      return withLock(async () => {
        const store = deps.store();
        const before = await store.load();
        const changes = plan(before);
        if (changes.length > 0) await commitLocal(store, before, changes);
      });
    },

    /**
     * 동기화 결과를 반영한다: 기기 레코드·동기화 상태를 읽어 `fn` 으로 다음 상태를 계산하고 저장한다.
     * 바뀐 store 에 알린다. 잠금 안에서 돈다.
     */
    applySync<T>(
      fn: (
        local: RecordMap,
        state: SyncState
      ) => {
        state: SyncState;
        changes: RecordChange[];
        quarantine?: Omit<QuarantineNote, "at">[];
        result: T;
      }
    ): Promise<T> {
      return withLock(async () => {
        const store = deps.store();
        const local = await store.load();
        const out = fn(local, loadState());
        // 받은 레코드와 새 섀도·커서를 함께 저장한다.
        const { quarantined } = await store.apply(out.changes, JSON.stringify(out.state));
        addQuarantine(quarantined);
        addQuarantine(out.quarantine ?? []);
        const stores = storesOf(out.changes);
        if (stores.length > 0) remoteListeners.forEach((listener) => listener(stores));
        return out.result;
      });
    },

    /** 기기 레코드 (잠금 안에서 읽는다). */
    loadRecords(): Promise<RecordMap> {
      // 목표가 생기기 전(스키마 v3)에 저장된 포트폴리오는 목표·소원 레코드로 올려 읽는다 (`up` 단계).
      return withLock(async () => withLegacyGoals(await deps.store().load()));
    },

    /** 동기화 상태를 지운다. */
    clearSyncState(): Promise<void> {
      return withLock(() => writeState(null));
    },

    /**
     * 보내지 못한 변경이 없을 때만 동기화 상태를 지운다 (cloud → local). 확인과 지우기 사이에 편집이 끼지
     * 않게 잠금 안에서 한다. 지웠으면 true.
     */
    clearSyncStateIfSent(): Promise<boolean> {
      return withLock(async () => {
        if (Object.keys(loadState().outbox).length > 0) return false;
        await writeState(null);
        return true;
      });
    },

    /**
     * cloud 로 바꾸는 중(`mode-switch.ts`)에는 모드가 아직 local 이어도 편집을 outbox 에 기록한다 — 합친
     * 뒤 모드가 바뀌기 전에 한 편집이 서버로 가지 않고, 이어지는 전체 pull 에 덮이지 않게.
     */
    setCloudOverride(on: boolean) {
      cloudOverride = on;
    },

    addQuarantine,
    hasUnseenQuarantine(): boolean {
      const log = readQuarantine();
      return log.entries.some((e) => log.seenAt === null || e.at > log.seenAt);
    },
    markQuarantineSeen() {
      const log = readQuarantine();
      if (log.entries.length === 0) return;
      deps.kv.setItem(QUARANTINE_KEY, JSON.stringify({ ...log, seenAt: now() }));
      quarantineListeners.forEach((listener) => listener());
    },

    onLocalChange(listener: () => void) {
      localListeners.add(listener);
      return () => localListeners.delete(listener);
    },
    onRemoteChange(listener: (stores: RecordStoreKey[]) => void) {
      remoteListeners.add(listener);
      return () => remoteListeners.delete(listener);
    },
    onQuarantine(listener: () => void) {
      quarantineListeners.add(listener);
      return () => quarantineListeners.delete(listener);
    },
  };

  async function commitLocal(store: DeviceRecordStore, before: RecordMap, changes: RecordChange[]) {
    if (!isCloud()) {
      addQuarantine((await store.apply(changes)).quarantined);
      return;
    }
    // 실제로 저장된 결과(정의의 normalize 를 거친 값)를 비교한다 — 기기 검증에 걸려 쓰지 않은 값은
    // 보내지 않는다. outbox 는 레코드와 같은 쓰기로 저장한다.
    const state = loadState();
    let recorded = false;
    const { quarantined } = await store.apply(changes, (after) => {
      const next = recordLocalChanges(state, before, after);
      if (next === state) return undefined;
      recorded = true;
      return JSON.stringify(next);
    });
    addQuarantine(quarantined);
    if (recorded) localListeners.forEach((listener) => listener());
  }
}
