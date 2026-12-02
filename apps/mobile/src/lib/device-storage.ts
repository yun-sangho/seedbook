import { isNativeAppUserAgent } from "@seedbook/domain/app-routes";
import type { StateStorage } from "zustand/middleware";
import { APP_BUILD } from "./native/device-db/app-build";
import {
  openCapacitorSnapshotStore,
  openCapacitorSqlDriver,
} from "./native/device-db/capacitor-driver";
import {
  type DeviceSnapshotStore,
  ensureDailySnapshot,
  runQuickCheck,
  type SnapshotReason,
  takeSnapshot,
} from "./native/device-db/integrity";
import { DEVICE_MIGRATIONS, migrateDeviceDatabase } from "./native/device-db/migrations";
import { clearRecords } from "./native/device-db/record-store";
import {
  isSettingsEnvelopeKey,
  readSettingsEnvelope,
  removeSettingsEnvelope,
  writeSettingsEnvelope,
} from "./native/device-db/settings-envelope";
import type { SqlDriver, SqlStatement } from "./native/device-db/sql-driver";
import {
  isDevSqliteOptIn,
  openSqlJsDriver,
  openSqlJsSnapshotStore,
} from "./native/device-db/sqljs-driver";
import {
  clearDeviceTables,
  isTableEnvelopeKey,
  readTableEnvelope,
  removeTableEnvelope,
  writeTableEnvelope,
} from "./native/device-db/table-envelopes";
import type { RecordChange } from "./sync/v2/changes";
import {
  createKvRecordStore,
  createSqlRecordStore,
  type DeviceRecordStore,
  SYNC_STATE_KEY,
} from "./sync/v2/device-record-store";
import { recordKey, typeRank } from "./sync/v2/records";

/**
 * 이 기기의 저장소. 브라우저는 localStorage, **네이티브 앱은 SQLite** 를 쓴다 — 앱에서는
 * localStorage 를 쓰지 않는다 (OS 가 저장 공간이 부족할 때 WebView 저장소를 지울 수 있다).
 *
 *   - `getItem` / `setItem` / `removeItem`: 작은 기기 상태 (동기화 대기열, 저장소 모드, 앱 잠금,
 *     화면 설정). 동기 API 라 앱에서는 시작할 때 SQLite 에서 메모리로 한 번 읽고, 쓰기는 메모리에
 *     바로 반영한 뒤 SQLite 에 차례로 저장한다. 저장소 모드는 서버처럼 `user_preference.storageMode`.
 *   - `readEnvelope` / `writeEnvelope`: Zustand persist envelope. 계정 설정은 레코드 `settings`
 *     (`native/device-db/settings-envelope.ts` — 쓰기는 `writeRecords()` 하나로 검증·체크섬·이력),
 *     계좌 총액 기록은 기기 표(`table-envelopes.ts`), 나머지(시세 캐시)는 `device_kv`.
 *   - `recordStore`: 자산 레코드 (`records`, 동기화 v2 의 기기 저장소). 자산 store 는 envelope 를 쓰지
 *     않는다 (`lib/hybrid-storage.ts`).
 *
 * 시작할 때 저장 틀 마이그레이션(바꾸기 전 스냅샷) → `PRAGMA quick_check` → 하루 1회 스냅샷 순서로
 * 준비한다 (`native/device-db/integrity.ts`).
 *
 * 계정 데이터(자산·동기화 대기열·저장소 모드·개인 설정)는 여기를 직접 쓰지 말고 계정별로 나누는
 * `account-storage.ts` 를 쓴다.
 *
 * 앱의 첫 읽기 전에 `whenReady()` 를 기다려야 한다. persist store 는 storage 가 기다리고,
 * 화면은 `HydrationGate` 가 그 store 들을 기다리므로 그 안의 컴포넌트는 따로 기다릴 필요가 없다.
 */
export interface DeviceStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  readEnvelope: (key: string) => string | null | Promise<string | null>;
  writeEnvelope: (key: string, value: string) => void | Promise<void>;
  removeEnvelope: (key: string) => void | Promise<void>;
  /** `getItem` 으로 읽을 수 있는 키 목록 (네이티브의 자산 테이블은 빠진다). */
  keys: () => string[];
  /** 이 기기의 Seedbook 데이터를 모두 지운다 (회원 탈퇴). */
  clear: () => void | Promise<void>;
  isReady: () => boolean;
  whenReady: () => Promise<void>;
  /**
   * 앱의 데이터베이스를 열거나 준비(저장 틀 마이그레이션)하지 못했다. 그러면 아무것도 읽거나 저장하지 않고
   * 앱을 막는다 (`DeviceStorageGate`) — 다른 저장소(localStorage)로 대신하면 그동안 입력한 데이터가 다음
   * 실행 때 보이지 않는다. 준비가 끝나기 전에는 false.
   */
  isUnavailable: () => boolean;
  /** 대기 중인 SQLite 쓰기가 끝날 때까지 기다린다. 모두 저장했으면 true, 남았으면 false. */
  flush: () => Promise<boolean>;
  /**
   * `records` 스냅샷을 남긴다 (`native/device-db/integrity.ts`). 남긴 이름, 스냅샷을 쓰지 않는 저장소
   * (브라우저 localStorage·SQLite 를 열지 못함)면 null. 실패하면 던진다.
   */
  snapshot: (reason: SnapshotReason) => Promise<string | null>;
  /**
   * 자산 레코드 저장소 (동기화 v2, `lib/sync/v2`). `prefix` 는 계정 자리 (`account-storage.ts`).
   * 앱의 기본 자리는 SQLite `records`, 그 밖(브라우저·앱의 다른 계정 자리)은 키 하나에 JSON.
   */
  recordStore: (prefix: string) => DeviceRecordStore;
}

/** 키 하나에 JSON 으로 두는 레코드 저장소의 키 (계정 자리 접두사 뒤). */
export const RECORD_DOCUMENT_KEY = "seedbook.records";

function kvRecordStore(storage: Pick<DeviceStorage, "getItem" | "setItem">, prefix: string) {
  return createKvRecordStore(
    { getItem: storage.getItem, setItem: storage.setItem },
    `${prefix}${RECORD_DOCUMENT_KEY}`,
    `${prefix}${SYNC_STATE_KEY}`
  );
}

type LegacyStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "clear" | "key" | "length"
>;

/** 접근이 막힌 localStorage (프라이빗 모드 등) 에서도 던지지 않는 래퍼. */
function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function storageKeys(storage: LegacyStorage): string[] {
  return safe(
    () => Array.from({ length: storage.length }, (_, i) => storage.key(i)),
    [] as Array<string | null>
  ).filter((key): key is string => key !== null);
}

function createBrowserStorage(storage: LegacyStorage): DeviceStorage {
  const getItem = (key: string) => safe(() => storage.getItem(key), null);
  const setItem = (key: string, value: string) =>
    safe(() => storage.setItem(key, value), undefined);
  const removeItem = (key: string) => safe(() => storage.removeItem(key), undefined);
  return {
    getItem,
    setItem,
    removeItem,
    readEnvelope: getItem,
    writeEnvelope: setItem,
    removeEnvelope: removeItem,
    keys: () => storageKeys(storage),
    clear: () => safe(() => storage.clear(), undefined),
    isReady: () => true,
    whenReady: () => Promise.resolve(),
    isUnavailable: () => false,
    flush: () => Promise.resolve(true),
    snapshot: () => Promise.resolve(null),
    recordStore: (prefix) => kvRecordStore({ getItem, setItem }, prefix),
  };
}

/** `device_kv` 대신 `user_preference` 컬럼에 두는 키 — 서버 스키마와 같은 자리. */
const PREFERENCE_COLUMN_KEYS: Record<string, { column: string; defaultValue: string }> = {
  "seedbook.storageMode": { column: "storageMode", defaultValue: "local" },
};

function kvWrite(key: string, value: string | null): SqlStatement {
  const preference = PREFERENCE_COLUMN_KEYS[key];
  if (preference) {
    return {
      sql: `INSERT INTO user_preference (id, ${preference.column}) VALUES (1, ?)
            ON CONFLICT(id) DO UPDATE SET ${preference.column} = excluded.${preference.column}`,
      params: [value ?? preference.defaultValue],
    };
  }
  if (value === null) return { sql: "DELETE FROM device_kv WHERE key = ?", params: [key] };
  return {
    sql: `INSERT INTO device_kv (key, value, updatedAt) VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = excluded.updatedAt`,
    params: [key, value, new Date().toISOString()],
  };
}

async function loadDeviceState(driver: SqlDriver): Promise<Map<string, string>> {
  const state = new Map<string, string>();
  const rows = await driver.query<{ key: string; value: string }>(
    "SELECT key, value FROM device_kv"
  );
  for (const row of rows) state.set(row.key, row.value);
  const [preference] = await driver.query<Record<string, string>>(
    `SELECT ${Object.values(PREFERENCE_COLUMN_KEYS)
      .map((p) => p.column)
      .join(", ")} FROM user_preference WHERE id = 1`
  );
  if (preference) {
    for (const [key, { column }] of Object.entries(PREFERENCE_COLUMN_KEYS)) {
      const value = preference[column];
      if (typeof value === "string") state.set(key, value);
    }
  }
  return state;
}

/** SQLite 에 envelope 로 두는 키 (그 밖은 `device_kv`). */
const isSqlEnvelopeKey = (key: string) => isTableEnvelopeKey(key) || isSettingsEnvelopeKey(key);

const sqlEnvelopes = {
  read: (driver: SqlDriver, key: string) =>
    isSettingsEnvelopeKey(key) ? readSettingsEnvelope(driver) : readTableEnvelope(driver, key),
  write: (driver: SqlDriver, key: string, value: string) =>
    isSettingsEnvelopeKey(key)
      ? writeSettingsEnvelope(driver, value, APP_BUILD)
      : writeTableEnvelope(driver, key, value),
  remove: (driver: SqlDriver, key: string) =>
    isSettingsEnvelopeKey(key)
      ? removeSettingsEnvelope(driver, APP_BUILD)
      : removeTableEnvelope(driver, key),
};

/** 옛 대체 경로가 남긴 레코드 문서의 원본을 남겨 두는 키 (문서 키 뒤에 붙인다, `device_kv`). */
const FALLBACK_RECORDS_SUFFIX = ".fallback";

const isRecordDocumentKey = (key: string) => key.endsWith(RECORD_DOCUMENT_KEY);

/**
 * 예전 앱 빌드가 데이터베이스를 열지 못했을 때 localStorage 에 쓴 자산 레코드 문서(`legacy`)를 이 자리의
 * 레코드 저장소(`target`)에 합친다. 이 기기에 이미 있는 레코드는 기기 값을 두고, 없는 레코드만 더한다.
 * 그 레코드는 서버가 모를 수 있으니, 동기화 상태가 있으면 다음 동기화를 처음부터 복구 모드로 받게 한다 —
 * 서버에 없는 레코드는 다시 만들고 다른 필드는 기기 값을 보낸다 (`applyPulled` 의 `recover`).
 */
async function mergeFallbackRecords(target: DeviceRecordStore, legacy: DeviceRecordStore) {
  const existing = await target.load();
  const missing: RecordChange[] = [...(await legacy.load()).values()]
    .filter((record) => !existing.has(recordKey(record.type, record.id)))
    .sort((a, b) => typeRank(a.type) - typeRank(b.type))
    .map((record) => ({ op: "put", ...record }));
  if (missing.length === 0) return;
  await target.apply(missing, () => {
    const raw = target.readSyncState();
    if (raw === null) return undefined;
    try {
      return JSON.stringify({ ...JSON.parse(raw), cursor: null, recover: true });
    } catch {
      // 읽을 수 없는 동기화 상태는 기록 계층이 알아서 복구 모드로 시작한다.
      return undefined;
    }
  });
}

/**
 * 이전 앱 빌드가 localStorage 에 남긴 값을 SQLite 로 옮긴다. `clear` 면 옮긴 뒤 localStorage 를
 * 비운다 (앱). 개발용 브라우저 SQLite 는 브라우저 데이터를 남겨 쿠키를 지우면 원래대로 돌아간다.
 *
 * 자산 레코드 문서(`…seedbook.records`)는 그 자리의 레코드에 합치고(`mergeFallbackRecords`) 원본도
 * `device_kv` 에 남긴다 — 예전 빌드는 데이터베이스를 열지 못하면 localStorage 에 자산을 썼다. 합치지 못한
 * 문서가 있으면 localStorage 를 비우지 않는다 (다음 실행 때 다시 합친다). 합치는 것은 옮긴 뒤 비울 때(앱)만.
 */
async function moveLegacyStorage(
  driver: SqlDriver,
  legacy: LegacyStorage,
  memory: Map<string, string>,
  clear: boolean,
  recordStoreAt: (prefix: string) => DeviceRecordStore
): Promise<void> {
  let merged = true;
  for (const key of storageKeys(legacy)) {
    const value = safe(() => legacy.getItem(key), null);
    if (value === null) continue;
    // 개발용 브라우저 SQLite(`clear` 아님)는 localStorage 를 비우지 않으므로 매번 합치지 않는다.
    if (clear && isRecordDocumentKey(key)) {
      const aside = `${key}${FALLBACK_RECORDS_SUFFIX}`;
      if (memory.get(aside) !== value) {
        memory.set(aside, value);
        await driver.batch([kvWrite(aside, value)]);
      }
      const prefix = key.slice(0, -RECORD_DOCUMENT_KEY.length);
      const fallback = createKvRecordStore({ getItem: () => value, setItem: () => undefined }, key);
      try {
        await mergeFallbackRecords(recordStoreAt(prefix), fallback);
      } catch (error) {
        console.warn(`[seedbook] could not merge ${key} left in localStorage`, error);
        merged = false;
      }
    } else if (isSqlEnvelopeKey(key)) {
      if ((await sqlEnvelopes.read(driver, key)) === null) {
        await sqlEnvelopes.write(driver, key, value);
      }
    } else if (!memory.has(key)) {
      memory.set(key, value);
      await driver.batch([kvWrite(key, value)]);
    }
  }
  if (clear && merged) safe(() => legacy.clear(), undefined);
}

export interface NativeStorageOptions {
  /** 스냅샷 보관소. 없으면 스냅샷을 남기지 않는다. */
  openSnapshots?: () => Promise<DeviceSnapshotStore | null>;
  /** 옛 localStorage 를 옮긴 뒤 비울지 (기본 true). */
  clearLegacy?: boolean;
}

/**
 * 데이터베이스를 쓸 수 있게 준비한다. 스냅샷이 실패해도 시작은 계속한다 — 그것 때문에 앱을 막지 않는다.
 * 저장 틀 마이그레이션이 실패하면 던진다 (앱이 막힌다, `isUnavailable`).
 */
async function prepareDatabase(
  driver: SqlDriver,
  options: NativeStorageOptions
): Promise<DeviceSnapshotStore | null> {
  const snapshots = await (options.openSnapshots?.() ?? Promise.resolve(null)).catch(
    (error: unknown) => {
      console.warn("[seedbook] snapshot store unavailable", error);
      return null;
    }
  );
  await migrateDeviceDatabase(driver, DEVICE_MIGRATIONS, {
    beforeMigrate: async () => {
      if (!snapshots) return;
      await takeSnapshot(driver, snapshots, "migration").catch((error: unknown) =>
        console.warn("[seedbook] snapshot before migration failed", error)
      );
    },
  });
  const check = await runQuickCheck(driver);
  // 손상이 보이면 스냅샷을 새로 만들지 않는다 — 좋은 스냅샷이 밀려나지 않게.
  if (snapshots && check.ok) {
    await ensureDailySnapshot(driver, snapshots).catch((error: unknown) =>
      console.warn("[seedbook] daily snapshot failed", error)
    );
  }
  return snapshots;
}

/** 실패한 쓰기를 다시 시도하기까지 기다리는 시간 (실패할 때마다 두 배, 최대값까지). */
const RETRY_BASE_MS = 2_000;
const RETRY_MAX_MS = 60_000;

/**
 * 네이티브 앱 저장소. SQLite 쓰기는 키마다 **마지막 값만** 대기열에 두고 차례로 저장한다 —
 * 같은 키를 여러 번 쓰면 마지막 것만 저장하고, 이미 저장한 값과 같으면 건너뛴다. 저장에
 * 실패한 값은 버리지 않고 대기열에 남겨 다음 쓰기·`flush`·재시도 타이머 때 다시 저장한다.
 * 데이터베이스를 열거나 준비하지 못하면 다른 저장소로 대신하지 않는다 — 아무것도 읽거나 저장하지 않고
 * `isUnavailable()` 로 알려 앱을 막는다 (`DeviceStorageGate`, 다시 시도는 `reloadApp()`).
 */
export function createNativeDeviceStorage(
  openDriver: () => Promise<SqlDriver | null>,
  legacy: LegacyStorage,
  options: NativeStorageOptions = {}
): DeviceStorage {
  const memory = new Map<string, string>();
  let driver: SqlDriver | null = null;
  let snapshots: DeviceSnapshotStore | null = null;
  let unavailable = false;
  let ready = false;

  const opened = (async () => {
    try {
      const opened = await openDriver();
      // copy-ignore: 개발자용 오류 (console.warn)
      if (!opened) throw new Error("SQLite plugin is not available in this app build");
      snapshots = await prepareDatabase(opened, options);
      const saved = await loadDeviceState(opened);
      // 준비 전에 쓴 값이 이긴다 (그 쓰기는 대기열에서 곧 저장된다).
      for (const [key, value] of saved) if (!memory.has(key)) memory.set(key, value);
      await moveLegacyStorage(opened, legacy, memory, options.clearLegacy ?? true, (prefix) =>
        recordStoreOn(opened, prefix)
      );
      driver = opened;
    } catch (error) {
      console.warn("[seedbook] could not open the device database", error);
      unavailable = true;
      memory.clear();
    } finally {
      ready = true;
    }
  })();

  /** 저장할 값 (null = 지우기). 키마다 마지막 값 하나, 쓴 순서대로. */
  const pending = new Map<string, string | null>();
  /** 마지막으로 저장에 성공한 값 — 같은 값은 다시 쓰지 않는다. */
  const written = new Map<string, string | null>();
  let draining: Promise<void> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelay = RETRY_BASE_MS;

  const save = async (db: SqlDriver, key: string, value: string | null) => {
    if (!isSqlEnvelopeKey(key)) await db.batch([kvWrite(key, value)]);
    else if (value === null) await sqlEnvelopes.remove(db, key);
    else await sqlEnvelopes.write(db, key, value);
  };

  const scheduleRetry = () => {
    if (retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void drain();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
  };

  const drainPending = async () => {
    await opened;
    // 데이터베이스를 열지 못했으면 저장하지 않는다 (앱이 막혀 있다).
    if (!driver) return;
    for (const [key, value] of pending) {
      pending.delete(key);
      // 저장하는 동안에는 저장된 값을 모른다 — 그 사이 이전 값으로 되돌리는 쓰기를 건너뛰면 안 된다.
      written.delete(key);
      try {
        await save(driver, key, value);
        written.set(key, value);
        retryDelay = RETRY_BASE_MS;
      } catch (error) {
        console.warn("[seedbook] SQLite write failed, will retry", error);
        // 그 사이 새 값이 들어왔으면 그것이 이긴다.
        if (!pending.has(key)) pending.set(key, value);
        scheduleRetry();
        return;
      }
    }
  };

  /** 대기열을 비운다. 이미 비우는 중이면 그것이 끝난 뒤 남은 것을 이어서 비운다. */
  const drain = (): Promise<void> => {
    const run = (draining ?? Promise.resolve()).then(drainPending);
    const current = run.finally(() => {
      if (draining === current) draining = null;
    });
    draining = current;
    return current;
  };

  const enqueue = (key: string, value: string | null): Promise<void> => {
    if (unavailable) return Promise.resolve();
    if (!pending.has(key) && written.has(key) && written.get(key) === value) {
      return draining ?? Promise.resolve();
    }
    // 지우고 다시 넣어 마지막으로 쓴 순서를 지킨다.
    pending.delete(key);
    pending.set(key, value);
    return drain();
  };

  /** 메모리에 두고 대기열로 저장하는 키 하나 (열지 못했으면 아무것도 하지 않는다). */
  const setMemory = (key: string, value: string | null) => {
    if (unavailable) return;
    if (value === null) memory.delete(key);
    else memory.set(key, value);
    void enqueue(key, value);
  };

  /**
   * 기본 자리는 레코드 테이블. 동기화 상태는 `device_kv` 행이지만 대기열을 거치지 않고 레코드와 같은
   * 트랜잭션으로 쓴다 — 저장한 뒤 메모리 값을 맞추고, 대기 중인 옛 값은 버린다 (더 새 값이 저장됐다).
   * 그 밖의 자리는 `device_kv` 의 키 하나에 JSON.
   */
  function recordStoreOn(db: SqlDriver, prefix: string): DeviceRecordStore {
    if (prefix === "") {
      return createSqlRecordStore(db, APP_BUILD, {
        read: () => memory.get(SYNC_STATE_KEY) ?? null,
        statement: (value) => kvWrite(SYNC_STATE_KEY, value),
        saved: (value) => {
          if (value === null) memory.delete(SYNC_STATE_KEY);
          else memory.set(SYNC_STATE_KEY, value);
          pending.delete(SYNC_STATE_KEY);
          written.set(SYNC_STATE_KEY, value);
        },
      });
    }
    return kvRecordStore({ getItem: (key) => memory.get(key) ?? null, setItem: setMemory }, prefix);
  }

  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: setMemory,
    removeItem: (key) => setMemory(key, null),
    readEnvelope: async (key) => {
      await drain();
      if (!driver) return null;
      if (!isSqlEnvelopeKey(key)) return memory.get(key) ?? null;
      // 저장에 실패해 대기 중인 값이 테이블보다 최신이다.
      if (pending.has(key)) return pending.get(key) ?? null;
      return sqlEnvelopes.read(driver, key);
    },
    writeEnvelope: (key, value) => {
      if (unavailable) return Promise.resolve();
      if (!isSqlEnvelopeKey(key)) memory.set(key, value);
      return enqueue(key, value);
    },
    removeEnvelope: (key) => {
      if (unavailable) return Promise.resolve();
      if (!isSqlEnvelopeKey(key)) memory.delete(key);
      return enqueue(key, null);
    },
    keys: () => [...memory.keys()],
    clear: async () => {
      memory.clear();
      pending.clear();
      written.clear();
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      await drain();
      if (driver) {
        await clearDeviceTables(driver);
        await clearRecords(driver);
      }
      // 예전 앱 빌드가 남긴 값까지.
      safe(() => legacy.clear(), undefined);
    },
    isReady: () => ready,
    whenReady: () => opened,
    isUnavailable: () => unavailable,
    flush: async () => {
      await drain();
      return !unavailable && pending.size === 0;
    },
    snapshot: async (reason) => {
      await opened;
      if (!driver || !snapshots) return null;
      return takeSnapshot(driver, snapshots, reason);
    },
    recordStore: (prefix) => {
      if (driver) return recordStoreOn(driver, prefix);
      // 준비 전(또는 열지 못함): 메모리 자리. 열지 못했으면 쓰기는 버려진다 — 앱이 막혀 있다.
      return kvRecordStore(
        { getItem: (key) => memory.get(key) ?? null, setItem: setMemory },
        prefix
      );
    },
  };
}

const serverStorage: DeviceStorage = {
  recordStore: () => kvRecordStore({ getItem: () => null, setItem: () => undefined }, ""),
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
  readEnvelope: () => null,
  writeEnvelope: () => undefined,
  removeEnvelope: () => undefined,
  keys: () => [],
  clear: () => undefined,
  isReady: () => true,
  whenReady: () => Promise.resolve(),
  isUnavailable: () => false,
  flush: () => Promise.resolve(true),
  snapshot: () => Promise.resolve(null),
};

let current: DeviceStorage | null = null;

/**
 * 이 기기의 저장소. 네이티브 앱이면 SQLite, 브라우저면 localStorage (앱
 * 개발 서버는 WASM SQLite — `isDevSqliteOptIn`), 서버 렌더링이면 빈 저장소.
 */
export function getDeviceStorage(): DeviceStorage {
  if (typeof window === "undefined") return serverStorage;
  if (current) return current;
  if (isNativeAppUserAgent(window.navigator.userAgent)) {
    const storage = createNativeDeviceStorage(openCapacitorSqlDriver, window.localStorage, {
      openSnapshots: openCapacitorSnapshotStore,
    });
    // 앱이 백그라운드로 가면 OS 가 곧 멈추거나 종료할 수 있다 — 실패해 기다리던 쓰기를
    // 재시도 타이머를 기다리지 않고 바로 다시 저장한다.
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") void storage.flush();
    };
    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", () => void storage.flush());
    current = storage;
  } else if (isDevSqliteOptIn()) {
    // 개발용: 앱과 같은 SQLite 저장 경로를 브라우저(WASM)에서 확인한다.
    current = createNativeDeviceStorage(openSqlJsDriver, window.localStorage, {
      openSnapshots: async () => openSqlJsSnapshotStore(),
      clearLegacy: false,
    });
  } else {
    current = createBrowserStorage(window.localStorage);
  }
  return current;
}

/** 네이티브 쪽이 답하지 않아도 화면이 멈추지 않게, 저장을 기다리는 최대 시간. */
const FLUSH_TIMEOUT_MS = 10_000;

const beforeFlush = new Set<() => Promise<unknown>>();

/**
 * 저장을 기다리기 전에 끝나야 하는 일 (기기 레코드 계층의 대기 중인 저장 — `lib/sync/record-sync.ts`).
 * 그 일이 쓴 값까지 저장된 뒤 새로고침하게 한다.
 */
export function onBeforeFlush(hook: () => Promise<unknown>): () => void {
  beforeFlush.add(hook);
  return () => beforeFlush.delete(hook);
}

/** 대기 중인 쓰기를 모두 저장했으면 true. 실패했거나 너무 오래 걸리면 false. */
export async function flushDeviceStorage(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), FLUSH_TIMEOUT_MS);
  });
  const flush = async () => {
    await Promise.all([...beforeFlush].map((hook) => hook().catch(() => undefined)));
    return getDeviceStorage().flush();
  };
  try {
    return await Promise.race([flush(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 대기 중인 쓰기를 저장한 뒤 새로고침한다. 앱의 쓰기는 하나씩 네이티브로 보내므로, 기다리지 않고
 * 새로고침하면 뒤에 줄 선 값이 사라진다. 저장에 실패해도 새로고침은 한다 — 저장됐을 때만
 * 새로고침해야 하면 `flushDeviceStorage()` 의 결과를 본다.
 */
export async function reloadApp(): Promise<void> {
  await flushDeviceStorage();
  window.location.reload();
}

/**
 * `reloadApp()` 처럼 저장을 기다린 뒤 `path` 에서 앱을 새로 시작한다. 지금 history 항목을 바꿔 써서
 * 뒤로가기로 떠난 화면에 돌아가지 않는다 (로그아웃 — 앞 계정의 화면을 남기지 않는다).
 */
export async function restartAppAt(path: string): Promise<void> {
  await flushDeviceStorage();
  window.location.replace(path);
}

/**
 * 준비된 뒤 `fn` 을 부른다. 브라우저는 처음부터 준비돼 있어 동기로 끝난다 (기존 동작 유지).
 */
export function afterDeviceStorageReady<T>(fn: () => T | PromiseLike<T>): T | PromiseLike<T> {
  const storage = getDeviceStorage();
  return storage.isReady() ? fn() : storage.whenReady().then(fn);
}

/**
 * 계정과 무관하게 이 기기에만 두는 persist store (시세 캐시) 의
 * `StateStorage`. `createJSONStorage(() => createDeviceStateStorage())` 로 쓴다.
 */
export function createDeviceStateStorage(): StateStorage {
  return {
    getItem: (name) =>
      afterDeviceStorageReady<string | null>(() => getDeviceStorage().readEnvelope(name)),
    setItem: (name, value) =>
      afterDeviceStorageReady(() => getDeviceStorage().writeEnvelope(name, value)),
    removeItem: (name) => afterDeviceStorageReady(() => getDeviceStorage().removeEnvelope(name)),
  };
}
