// @vitest-environment jsdom
import { createNativeDeviceStorage, type DeviceStorage } from "@mobile/lib/device-storage";
import type { SqlDriver } from "@mobile/lib/native/device-db/sql-driver";
import {
  ACCOUNT_A,
  accountItem,
  envelope,
  investmentState,
} from "@mobile/lib/native/device-db/testing/envelope-fixtures";
import { createNodeSqliteDriver } from "@mobile/lib/native/device-db/testing/node-sqlite-driver";
import { SCHEMA_VERSION } from "@seedbook/domain";
import { beforeEach, describe, expect, it } from "vitest";
import { createKvRecordStore, type DeviceRecordStore } from "./device-record-store";
import {
  createRecordLayer,
  type RecordLayer,
  SYNC_STATE_KEY,
  UNREADABLE_SYNC_STATE_KEY,
} from "./record-layer";
import { recordKey } from "./records";
import { DEVICE_SCHEMA_KEY } from "./schema-upgrade";
import { INVESTMENT_STORE } from "./store-records";
import { emptySyncState } from "./sync-state";
import { memoryDevice } from "./testing";

const ACCOUNT = recordKey("account", ACCOUNT_A);

/** 같은 SQLite 위에서, `limit` 번째 batch 부터는 영영 끝나지 않는 드라이버 (그 순간 WebView 가 죽었다). */
function dyingDriver(inner: SqlDriver, limit: number) {
  let count = 0;
  const driver: SqlDriver = {
    query: inner.query,
    batch: (statements) => {
      count += 1;
      if (count > limit) return new Promise<void>(() => undefined);
      return inner.batch(statements);
    },
  };
  return {
    driver,
    /** 지금부터 센다 (앱 시작 준비는 빼고). */
    startCounting: () => {
      count = 0;
    },
  };
}

function layerOn(storage: DeviceStorage, prefix: string, cloud = true): RecordLayer {
  return createRecordLayer({
    store: () => storage.recordStore(prefix),
    kv: {
      getItem: (key) => storage.getItem(prefix + key),
      setItem: (key, value) => storage.setItem(prefix + key, value),
    },
    isCloud: () => cloud,
  });
}

/** 마이크로태스크·타이머 몇 바퀴 — 기다리지 않은 쓰기가 갈 수 있는 만큼 가게 한다. */
async function settle() {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => window.localStorage.clear());

describe("record layer — a crash between the record write and the outbox write", () => {
  // 기본 자리는 SQLite `records`, 다른 계정 자리는 `device_kv` 의 키 하나.
  for (const prefix of ["", "seedbook.account.u2."]) {
    it(`never keeps a cloud edit in the records without it in the outbox (slot "${prefix}")`, async () => {
      const results: Array<{ limit: number; record: boolean; outbox: boolean }> = [];
      for (let limit = 0; limit <= 4; limit += 1) {
        window.localStorage.clear();
        const inner = createNodeSqliteDriver();
        const dying = dyingDriver(inner, Number.POSITIVE_INFINITY);
        const storage = createNativeDeviceStorage(async () => dying.driver, window.localStorage);
        await storage.whenReady();
        const layer = layerOn(storage, prefix);
        await layer.idle();
        await settle();

        // 여기부터 `limit` 번의 SQLite 쓰기만 끝나고 앱이 죽는다.
        const counted = dyingDriver(inner, limit);
        Object.assign(dying.driver, counted.driver);
        void layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
        await settle();

        // 다시 연다 (같은 SQLite).
        const reopened = createNativeDeviceStorage(async () => inner, window.localStorage);
        await reopened.whenReady();
        const after = layerOn(reopened, prefix);
        const record = (await after.loadRecords()).has(ACCOUNT);
        const outbox = ACCOUNT in after.loadState().outbox;
        results.push({ limit, record, outbox });
      }
      for (const result of results) {
        expect(result, `after ${result.limit} writes`).toMatchObject({ outbox: result.record });
      }
      // 끝까지 쓰면 둘 다 남는다.
      expect(results.at(-1)).toMatchObject({ record: true, outbox: true });
    });
  }

  it("keeps a pulled record and the new cursor together (slot '')", async () => {
    const inner = createNodeSqliteDriver();
    const dying = dyingDriver(inner, Number.POSITIVE_INFINITY);
    const storage = createNativeDeviceStorage(async () => dying.driver, window.localStorage);
    await storage.whenReady();
    const layer = layerOn(storage, "");
    await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    await settle();

    // pull 반영의 첫 쓰기만 끝나고 앱이 죽는다.
    Object.assign(dying.driver, dyingDriver(inner, 1).driver);
    void layer.applySync((local, state) => {
      const account = local.get(ACCOUNT);
      if (!account) throw new Error("no account");
      return {
        state: { ...state, cursor: "c9" },
        changes: [
          {
            op: "put",
            type: "account",
            id: ACCOUNT_A,
            parentId: account.parentId,
            sortKey: account.sortKey,
            fields: { ...account.fields, accountName: "서버 이름" },
          },
        ],
        result: undefined,
      };
    });
    await settle();

    const reopened = createNativeDeviceStorage(async () => inner, window.localStorage);
    await reopened.whenReady();
    const after = layerOn(reopened, "");
    const pulled = (await after.loadRecords()).get(ACCOUNT)?.fields.accountName === "서버 이름";
    expect(after.loadState().cursor === "c9").toBe(pulled);
  });
});

describe("record layer — sync state saved before it moved into the record document", () => {
  const legacy = (cursor: string) =>
    JSON.stringify({ ...emptySyncState("2026-01-01T00:00:00.000Z"), cursor });

  it("reads the old key until the document has its own sync state", async () => {
    const device = memoryDevice();
    device.kv.setItem(SYNC_STATE_KEY, legacy("old"));
    expect(device.layer.loadState().cursor).toBe("old");

    await device.layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    expect(device.layer.loadState()).toMatchObject({ cursor: "old" });
    expect(ACCOUNT in device.layer.loadState().outbox).toBe(true);
  });

  it("does not fall back to the old key after the state is cleared", async () => {
    const device = memoryDevice();
    device.kv.setItem(SYNC_STATE_KEY, legacy("old"));

    await device.layer.clearSyncState();

    expect(device.layer.loadState().cursor).toBeNull();
  });
});

describe("record layer — unreadable sync state", () => {
  /** 기기 레코드 문서의 동기화 상태를 바꿔 둔다 (저장소가 깨졌다). */
  function breakSyncState(device: ReturnType<typeof memoryDevice>, sync: string) {
    const doc = JSON.parse(device.kv.getItem("seedbook.records") ?? "{}");
    device.kv.setItem("seedbook.records", JSON.stringify({ ...doc, sync }));
  }

  it("keeps the unreadable original aside and starts over in recovery", async () => {
    const device = memoryDevice();
    await device.layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    breakSyncState(device, "{broken");

    const state = device.layer.loadState();

    expect(state).toMatchObject({ cursor: null, outbox: {}, recover: true });
    expect(device.kv.getItem(UNREADABLE_SYNC_STATE_KEY)).toBe("{broken");
  });

  it("treats a sync state without an outbox as unreadable", async () => {
    const device = memoryDevice();
    await device.layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    breakSyncState(device, JSON.stringify({ v: 2, cursor: "c1", shadow: {} }));

    expect(device.layer.loadState().recover).toBe(true);
    expect(device.kv.getItem(UNREADABLE_SYNC_STATE_KEY)).toContain('"cursor":"c1"');
  });
});

describe("record layer — lock", () => {
  it("runs the next job after a job fails", async () => {
    const { layer } = memoryDevice();
    const failed = layer.applySync(() => {
      throw new Error("boom");
    });
    const next = layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));

    await expect(failed).rejects.toThrow("boom");
    await next;
    expect((await layer.loadRecords()).has(ACCOUNT)).toBe(true);
  });

  it("does not run a job when the schema upgrade fails, and retries the upgrade next time", async () => {
    const { kv } = memoryDevice();
    let failUpgrade = true;
    // upgrade 읽기만 실패하는 저장소.
    const base = createKvRecordStore(kv, "seedbook.records");
    const store: DeviceRecordStore = {
      ...base,
      loadForUpgrade: async () => {
        if (failUpgrade) throw new Error("disk");
        return base.loadForUpgrade();
      },
    };
    kv.setItem(DEVICE_SCHEMA_KEY, "4");
    const layer = createRecordLayer({ store: () => store, kv, isCloud: () => true });

    await expect(layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6))).rejects.toThrow(
      "disk"
    );
    expect(await base.load()).toEqual(new Map());
    expect(kv.getItem(DEVICE_SCHEMA_KEY)).toBe("4");

    failUpgrade = false;
    await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    expect((await layer.loadRecords()).has(ACCOUNT)).toBe(true);
    expect(kv.getItem(DEVICE_SCHEMA_KEY)).toBe(String(SCHEMA_VERSION));
  });
});

describe("record layer — commit", () => {
  it("puts a cloud edit in the outbox with only the changed field", async () => {
    const { layer } = memoryDevice();
    await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    await layer.applySync((local, state) => ({
      // 서버가 받은 뒤처럼: outbox 를 비우고 섀도에 지금 값을 둔다.
      state: {
        ...state,
        outbox: {},
        shadow: Object.fromEntries(
          [...local].map(([k, r]) => [
            k,
            { parentId: r.parentId, changeSeq: "1", sortKey: r.sortKey, fields: r.fields },
          ])
        ),
      },
      changes: [],
      result: undefined,
    }));

    await layer.saveStore(
      INVESTMENT_STORE,
      envelope({ investments: [accountItem(ACCOUNT_A, "새 이름")] }, 6)
    );

    expect(layer.loadState().outbox[ACCOUNT]).toMatchObject({
      op: "patch",
      fields: { accountName: "새 이름" },
    });
  });

  it("does not touch the outbox in local mode", async () => {
    const { layer } = memoryDevice({ cloud: false });
    await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    expect(layer.loadState().outbox).toEqual({});
  });

  it("treats the layer as cloud once a mode switch has started", async () => {
    const { layer } = memoryDevice({ cloud: false });
    layer.setCloudOverride(true);
    await layer.saveStore(INVESTMENT_STORE, envelope(investmentState(), 6));
    expect(layer.loadState().outbox[ACCOUNT]).toMatchObject({ op: "create" });
  });
});
