// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createNativeDeviceStorage } from "./device-storage";
import { META_LAST_QUICK_CHECK, readMeta } from "./native/device-db/device-meta";
import { DEVICE_MIGRATIONS, migrateDeviceDatabase } from "./native/device-db/migrations";
import type { SqlDriver, SqlStatement } from "./native/device-db/sql-driver";
import { createMemorySnapshotStore } from "./native/device-db/testing/memory-snapshot-store";
import { createNodeSqliteDriver } from "./native/device-db/testing/node-sqlite-driver";
import type { RecordChange } from "./sync/v2/changes";
import { createKvRecordStore } from "./sync/v2/device-record-store";
import type { RecordMap } from "./sync/v2/records";
import { emptySyncState } from "./sync/v2/sync-state";
import { memoryKv } from "./sync/v2/testing";

/** 계정 설정 envelope — SQLite 에 레코드(`settings`)로 두는 envelope. */
const preferencesEnvelope = (accountSortOption: string) =>
  JSON.stringify({ state: { accountSortOption }, version: 1 });

let driver: SqlDriver;

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const HOLDING_A = "33333333-3333-4333-8333-333333333333";
const HOLDING_B = "44444444-4444-4444-8444-444444444444";

const holding = (id: string, name: string): RecordChange => ({
  op: "put",
  type: "holding",
  id,
  parentId: ACCOUNT,
  sortKey: "a0",
  fields: { market: "KRX", ticker: id.slice(0, 6), name, currency: "KRW", quantity: 10, memo: "" },
});

/** 서버와 한 번 맞춘 동기화 상태 (커서·섀도가 있다). */
const syncedState = () => ({
  ...emptySyncState("2026-12-01T00:00:00.000Z"),
  cursor: "cursor-1",
  shadow: {
    [`holding:${HOLDING_A}`]: { parentId: ACCOUNT, changeSeq: "1", sortKey: "a0", fields: {} },
  },
});

/** 기기에 저장된 계정 설정의 계좌 정렬 (레코드). */
const savedSorts = () =>
  driver.query(
    `SELECT json_extract(data, '$.accountSortOption') AS sort FROM records
      WHERE type = 'settings' AND deletedAt IS NULL`
  );

beforeEach(() => {
  window.localStorage.clear();
  driver = createNodeSqliteDriver();
});

function nativeStorage() {
  return createNativeDeviceStorage(async () => driver, window.localStorage);
}

/** 실제 SQLite 를 감싸 batch 호출을 기록하고, `failNext` 만큼 실패시킨다. */
function recordingDriver(inner: SqlDriver) {
  const batches: SqlStatement[][] = [];
  const control = { failNext: 0 };
  const wrapped: SqlDriver = {
    query: inner.query,
    batch: async (statements) => {
      if (control.failNext > 0) {
        control.failNext -= 1;
        throw new Error("disk I/O error");
      }
      batches.push(statements);
      await inner.batch(statements);
    },
  };
  const writesTo = (table: string) =>
    batches.filter((statements) => statements.some((s) => s.sql.includes(`INSERT INTO ${table}`)))
      .length;
  return { driver: wrapped, control, writesTo };
}

describe("createNativeDeviceStorage startup", () => {
  it("snapshots the records before a storage migration and once a day", async () => {
    await migrateDeviceDatabase(driver);
    const snapshots = createMemorySnapshotStore();
    await nativeStorage().writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));
    const extra = { version: 99, statements: ["CREATE TABLE later_table (x TEXT)"] };
    DEVICE_MIGRATIONS.push(extra);
    try {
      const storage = createNativeDeviceStorage(async () => driver, window.localStorage, {
        openSnapshots: async () => snapshots,
      });
      await storage.whenReady();
    } finally {
      DEVICE_MIGRATIONS.pop();
    }

    const names = (await snapshots.list()).sort();
    expect(names.map((n) => n.replace(/\d+T\d+/, ""))).toEqual([
      "seedbooksnapdaily",
      "seedbooksnapmigration",
    ]);
    expect(await snapshots.read(names[1] as string)).toHaveLength(1);
  });

  it("snapshots the records on request (before an app bundle update)", async () => {
    const snapshots = createMemorySnapshotStore();
    const storage = createNativeDeviceStorage(async () => driver, window.localStorage, {
      openSnapshots: async () => snapshots,
    });
    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));

    const name = await storage.snapshot("update");

    expect(name).toMatch(/update$/);
    expect(await snapshots.read(name as string)).toHaveLength(1);
  });

  it("has no snapshot to take without a snapshot store", async () => {
    const storage = nativeStorage();

    expect(await storage.snapshot("update")).toBeNull();
  });

  it("runs PRAGMA quick_check on launch", async () => {
    await nativeStorage().whenReady();

    expect(await readMeta(driver, META_LAST_QUICK_CHECK)).toContain('"ok":true');
  });

  it("still opens when the snapshot store fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const storage = createNativeDeviceStorage(async () => driver, window.localStorage, {
      openSnapshots: async () => {
        throw new Error("no plugin");
      },
    });

    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));

    expect(await savedSorts()).toEqual([{ sort: "계좌" }]);
  });
});

describe("createNativeDeviceStorage", () => {
  it("reads device state saved on an earlier launch synchronously once ready", async () => {
    await migrateDeviceDatabase(driver);
    await driver.batch([
      {
        sql: "INSERT INTO device_kv (key, value, updatedAt) VALUES (?, ?, ?)",
        params: ["seedbook.app-lock", "on", "2026-11-16T00:00:00.000Z"],
      },
    ]);
    const storage = nativeStorage();

    await storage.whenReady();

    expect(storage.getItem("seedbook.app-lock")).toBe("on");
  });

  it("saves small device state to the device_kv table, not localStorage", async () => {
    const storage = nativeStorage();
    await storage.whenReady();

    storage.setItem("seedbook.mobile.accountSort", "nameAsc");
    await storage.flush();

    expect(await driver.query("SELECT key, value FROM device_kv")).toEqual([
      { key: "seedbook.mobile.accountSort", value: "nameAsc" },
    ]);
    expect(window.localStorage.length).toBe(0);
  });

  it("saves the account preferences as the settings record", async () => {
    const storage = nativeStorage();

    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("증권 계좌"));

    expect(await savedSorts()).toEqual([{ sort: "증권 계좌" }]);
    const read = JSON.parse((await storage.readEnvelope("seedbook.preferences")) as string);
    expect(read.state.accountSortOption).toBe("증권 계좌");
  });

  it("keeps other persisted stores (price cache) in device_kv", async () => {
    const storage = nativeStorage();

    await storage.writeEnvelope("stock-price-cache", '{"state":{"entries":{}},"version":2}');

    expect(await storage.readEnvelope("stock-price-cache")).toBe(
      '{"state":{"entries":{}},"version":2}'
    );
    expect(await driver.query("SELECT key FROM device_kv")).toEqual([{ key: "stock-price-cache" }]);
  });

  it("keeps the storage mode in user_preference.storageMode like the server", async () => {
    const storage = nativeStorage();
    await storage.whenReady();

    storage.setItem("seedbook.storageMode", "cloud");
    await storage.flush();

    expect(await driver.query("SELECT storageMode FROM user_preference")).toEqual([
      { storageMode: "cloud" },
    ]);
    const relaunched = nativeStorage();
    await relaunched.whenReady();
    expect(relaunched.getItem("seedbook.storageMode")).toBe("cloud");
  });

  it("moves data an earlier app build left in localStorage into SQLite and empties localStorage", async () => {
    window.localStorage.setItem("seedbook.preferences", preferencesEnvelope("예전 계좌"));
    window.localStorage.setItem("seedbook.app-lock", "on");
    const storage = nativeStorage();

    await storage.whenReady();

    expect(await savedSorts()).toEqual([{ sort: "예전 계좌" }]);
    expect(storage.getItem("seedbook.app-lock")).toBe("on");
    expect(window.localStorage.length).toBe(0);
  });

  it("does not overwrite data already in SQLite with a leftover localStorage copy", async () => {
    const first = nativeStorage();
    await first.writeEnvelope("seedbook.preferences", preferencesEnvelope("SQLite 계좌"));
    window.localStorage.setItem("seedbook.preferences", preferencesEnvelope("남은 계좌"));

    const relaunched = nativeStorage();
    await relaunched.whenReady();

    expect(await savedSorts()).toEqual([{ sort: "SQLite 계좌" }]);
  });

  it("keeps a write made before the database finished loading", async () => {
    await migrateDeviceDatabase(driver);
    await driver.batch([
      {
        sql: "INSERT INTO device_kv (key, value, updatedAt) VALUES (?, ?, ?)",
        params: ["seedbook.mobile.accountSort", "old", "2026-11-16T00:00:00.000Z"],
      },
    ]);
    const storage = nativeStorage();

    storage.setItem("seedbook.mobile.accountSort", "new");
    await storage.whenReady();
    await storage.flush();

    expect(storage.getItem("seedbook.mobile.accountSort")).toBe("new");
    expect(await driver.query("SELECT value FROM device_kv")).toEqual([{ value: "new" }]);
  });

  it("applies envelope writes in call order", async () => {
    const storage = nativeStorage();

    void storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("처음"));
    void storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("나중"));

    const read = JSON.parse((await storage.readEnvelope("seedbook.preferences")) as string);
    expect(read.state.accountSortOption).toBe("나중");
  });

  it("writes only the latest envelope when several are waiting for the same key", async () => {
    const recording = recordingDriver(driver);
    const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);

    void storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("1"));
    void storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("2"));
    void storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("3"));
    await storage.flush();

    expect(recording.writesTo("records")).toBe(1);
    expect(await savedSorts()).toEqual([{ sort: "3" }]);
  });

  it("does not rewrite the record when the envelope did not change", async () => {
    const recording = recordingDriver(driver);
    const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);
    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));

    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));

    expect(recording.writesTo("records")).toBe(1);
  });

  it("keeps a failed write and saves it on the next flush", async () => {
    const recording = recordingDriver(driver);
    const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);
    await storage.whenReady();
    recording.control.failNext = 1;

    storage.setItem("seedbook.app-lock", "on"); // 이 쓰기는 실패한다
    await storage.flush();

    expect(recording.control.failNext).toBe(0);
    expect(await driver.query("SELECT value FROM device_kv")).toEqual([{ value: "on" }]);
  });

  it("reports whether every waiting write was saved", async () => {
    const recording = recordingDriver(driver);
    const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);
    await storage.whenReady();
    recording.control.failNext = 2;

    storage.setItem("seedbook.app-lock", "on");

    expect(await storage.flush()).toBe(false);
    expect(await storage.flush()).toBe(true);
  });

  it("saves a value that goes back to the old one while another write is in flight", async () => {
    let release: () => void = () => undefined;
    let gate: Promise<void> = Promise.resolve();
    const storage = createNativeDeviceStorage(
      async () => ({
        query: driver.query,
        batch: async (statements) => {
          await gate;
          await driver.batch(statements);
        },
      }),
      window.localStorage
    );
    storage.setItem("seedbook.app-lock", "off");
    await storage.flush();
    gate = new Promise((resolve) => {
      release = resolve;
    });
    storage.setItem("seedbook.app-lock", "on");
    await new Promise((resolve) => setTimeout(resolve, 0)); // "on" 저장이 시작됨

    storage.setItem("seedbook.app-lock", "off");
    release();
    await storage.flush();

    expect(await driver.query("SELECT value FROM device_kv")).toEqual([{ value: "off" }]);
  });

  it("reads back an envelope whose write failed instead of the older saved copy", async () => {
    const recording = recordingDriver(driver);
    const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);
    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("예전"));
    recording.control.failNext = 1;

    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("새"));

    const read = JSON.parse((await storage.readEnvelope("seedbook.preferences")) as string);
    expect(read.state.accountSortOption).toBe("새");
  });

  it("retries a failed write on its own after a delay", async () => {
    vi.useFakeTimers();
    try {
      const recording = recordingDriver(driver);
      const storage = createNativeDeviceStorage(async () => recording.driver, window.localStorage);
      await storage.whenReady();
      recording.control.failNext = 1;

      storage.setItem("seedbook.app-lock", "on");
      await vi.advanceTimersByTimeAsync(0);
      expect(await driver.query("SELECT value FROM device_kv")).toEqual([]);
      await vi.advanceTimersByTimeAsync(2_000);

      expect(await driver.query("SELECT value FROM device_kv")).toEqual([{ value: "on" }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears every table and the in-memory state", async () => {
    const storage = nativeStorage();
    await storage.writeEnvelope("seedbook.preferences", preferencesEnvelope("계좌"));
    storage.setItem("seedbook.app-lock", "on");

    await storage.clear();

    expect(storage.getItem("seedbook.app-lock")).toBeNull();
    expect(await storage.readEnvelope("seedbook.preferences")).toBeNull();
    expect(await driver.query("SELECT * FROM device_kv")).toEqual([]);
  });

  it("blocks the app instead of using localStorage when the app build has no SQLite plugin", async () => {
    const storage = createNativeDeviceStorage(async () => null, window.localStorage);
    await storage.whenReady();

    expect(storage.isUnavailable()).toBe(true);
  });

  it("blocks the app and saves nothing when opening the database fails", async () => {
    window.localStorage.setItem("seedbook.app-lock", "on");
    const storage = createNativeDeviceStorage(async () => {
      throw new Error("plugin not implemented");
    }, window.localStorage);
    await storage.whenReady();

    storage.setItem("seedbook.storageMode", "local");
    await storage.writeEnvelope("investment-storage", "{}");
    await storage.recordStore("").apply([holding(HOLDING_A, "삼성전자")]);

    expect(storage.isUnavailable()).toBe(true);
    expect(storage.getItem("seedbook.app-lock")).toBeNull();
    expect(await storage.readEnvelope("investment-storage")).toBeNull();
    expect(await storage.recordStore("").load()).toEqual(new Map());
    expect(Object.keys(window.localStorage)).toEqual(["seedbook.app-lock"]);
    expect(await storage.flush()).toBe(false);
  });

  it("blocks the app when the storage migration fails", async () => {
    const failing: SqlDriver = {
      query: driver.query,
      batch: async () => {
        throw new Error("disk I/O error");
      },
    };
    const storage = createNativeDeviceStorage(async () => failing, window.localStorage);
    await storage.whenReady();

    expect(storage.isUnavailable()).toBe(true);
  });

  it("opens normally on the next try after a failed open", async () => {
    let fail = true;
    const open = async () => {
      if (fail) throw new Error("busy");
      return driver;
    };
    await createNativeDeviceStorage(open, window.localStorage).whenReady();

    fail = false;
    const retried = createNativeDeviceStorage(open, window.localStorage);
    await retried.whenReady();
    retried.setItem("seedbook.app-lock", "on");
    await retried.flush();

    expect(retried.isUnavailable()).toBe(false);
    expect(
      await driver.query("SELECT value FROM device_kv WHERE key = 'seedbook.app-lock'")
    ).toEqual([{ value: "on" }]);
  });
});

describe("createNativeDeviceStorage — records an earlier localStorage fallback left", () => {
  /** 예전 대체 경로(localStorage)가 남긴 자산 레코드 문서 (`createKvRecordStore` 의 모양). */
  function leaveFallbackRecords(prefix: string, changes: RecordChange[], sync?: string) {
    const kv = memoryKv();
    void createKvRecordStore(kv, `${prefix}seedbook.records`).apply(changes, sync);
    const raw = kv.getItem(`${prefix}seedbook.records`);
    if (raw === null) throw new Error("no document");
    window.localStorage.setItem(`${prefix}seedbook.records`, raw);
    return raw;
  }

  const names = (records: RecordMap) => [...records.values()].map((r) => r.fields.name).sort();

  it("merges them into the records table, keeping the SQLite copy of a record both have", async () => {
    const first = nativeStorage();
    await first.whenReady();
    await first.recordStore("").apply([holding(HOLDING_A, "SQLite 삼성전자")]);
    leaveFallbackRecords("", [
      holding(HOLDING_A, "대체 삼성전자"),
      holding(HOLDING_B, "대체 SK하이닉스"),
    ]);

    const relaunched = nativeStorage();
    await relaunched.whenReady();

    expect(names(await relaunched.recordStore("").load())).toEqual([
      "SQLite 삼성전자",
      "대체 SK하이닉스",
    ]);
    expect(window.localStorage.length).toBe(0);
  });

  it("keeps the original document aside in device_kv", async () => {
    const raw = leaveFallbackRecords("", [holding(HOLDING_B, "대체 SK하이닉스")]);

    const storage = nativeStorage();
    await storage.whenReady();

    expect(storage.getItem("seedbook.records.fallback")).toBe(raw);
  });

  it("makes the next sync start over in recovery so the merged records reach the server", async () => {
    const first = nativeStorage();
    await first.whenReady();
    await first
      .recordStore("")
      .apply([holding(HOLDING_A, "SQLite 삼성전자")], JSON.stringify(syncedState()));
    leaveFallbackRecords("", [holding(HOLDING_B, "대체 SK하이닉스")]);

    const relaunched = nativeStorage();
    await relaunched.whenReady();

    const state = JSON.parse(relaunched.recordStore("").readSyncState() ?? "null");
    expect(state).toMatchObject({ cursor: null, recover: true, shadow: syncedState().shadow });
  });

  it("merges another account's leftover document into that account's document", async () => {
    const prefix = "seedbook.account.user-2.";
    const first = nativeStorage();
    await first.whenReady();
    await first.recordStore(prefix).apply([holding(HOLDING_A, "SQLite 삼성전자")]);
    await first.flush();
    leaveFallbackRecords(prefix, [holding(HOLDING_B, "대체 SK하이닉스")]);

    const relaunched = nativeStorage();
    await relaunched.whenReady();

    expect(names(await relaunched.recordStore(prefix).load())).toEqual([
      "SQLite 삼성전자",
      "대체 SK하이닉스",
    ]);
  });
});
