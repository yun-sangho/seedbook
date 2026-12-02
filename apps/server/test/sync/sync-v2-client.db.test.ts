import { randomUUID } from "node:crypto";
import { createNativeDeviceStorage, type DeviceStorage } from "@mobile/lib/device-storage";
import type { SqlDriver } from "@mobile/lib/native/device-db/sql-driver";
import { createNodeSqliteDriver } from "@mobile/lib/native/device-db/testing/node-sqlite-driver";
import { buildRecordBackup, parseBackupFile } from "@mobile/lib/sync/v2/backup";
import { createSyncEngine } from "@mobile/lib/sync/v2/engine";
import { finishCloudForLocal, mergeLocalIntoCloud } from "@mobile/lib/sync/v2/mode-switch";
import { createRecordLayer } from "@mobile/lib/sync/v2/record-layer";
import { composeStore, INVESTMENT_STORE, PORTFOLIO_STORE } from "@mobile/lib/sync/v2/store-records";
import { memoryDevice } from "@mobile/lib/sync/v2/testing";
import { encodeCursor, handlePull } from "@server/sync/v2/pull";
import { handlePush } from "@server/sync/v2/push";
import { openTestDb } from "@test/db/test-db";
import { afterAll, describe, expect, it } from "vitest";

/**
 * 동기화 v2 클라이언트 ↔ 실제 push/pull 핸들러 + 테스트 DB (설계 §9.4 "오래된 기기" 시나리오).
 * 기기는 브라우저와 같은 키-값 레코드 저장소를 쓴다.
 */

const { db, createTestUser, close } = openTestDb();
afterAll(close);

/** 한 사용자의 서버로 보내는 fetch (Next 라우트 대신 핸들러를 바로 부른다). */
function serverFetch(userId: string): typeof fetch {
  const deps = { db, resolveUserId: async () => userId, log: () => {} };
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(new URL(String(input), "http://localhost"), init);
    return String(input).includes("/push") ? handlePush(request, deps) : handlePull(request, deps);
  }) as typeof fetch;
}

function device(userId: string, options: { cloud?: boolean } = {}) {
  const d = memoryDevice({ cloud: options.cloud ?? true });
  const online = { value: true };
  const fetchFn = serverFetch(userId);
  const engine = createSyncEngine({
    layer: d.layer,
    client: "test",
    fetchFn: (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!online.value) throw new TypeError("offline");
      return fetchFn(input, init);
    }) as typeof fetch,
  });
  const investments = async () =>
    composeStore(INVESTMENT_STORE, await d.layer.loadRecords()).investments as Array<
      Record<string, unknown> & { holdings: Array<Record<string, unknown>> }
    >;
  return { ...d, engine, online, investments };
}

/** 빈 localStorage (앱은 옛 값을 옮길 때만 본다). */
const noLegacyStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
  clear: () => undefined,
  key: () => null,
  length: 0,
};

/**
 * 앱처럼 SQLite 기기 저장소를 쓰는 기기. `die()` 뒤로는 SQLite 쓰기가 끝나지 않는다 (WebView 가 죽었다).
 * 같은 SQLite 로 `reopen()` 하면 앱을 다시 연 것이다.
 */
async function appDevice(userId: string, sqlite: SqlDriver = createNodeSqliteDriver()) {
  let dead = false;
  let allowed = 0;
  const driver: SqlDriver = {
    query: sqlite.query,
    batch: (statements) => {
      if (dead && allowed-- <= 0) return new Promise<void>(() => undefined);
      return sqlite.batch(statements);
    },
  };
  const storage: DeviceStorage = createNativeDeviceStorage(async () => driver, noLegacyStorage);
  await storage.whenReady();
  const layer = createRecordLayer({
    store: () => storage.recordStore(""),
    kv: storage,
    isCloud: () => true,
  });
  const engine = createSyncEngine({ layer, client: "test", fetchFn: serverFetch(userId) });
  const investments = async () =>
    composeStore(INVESTMENT_STORE, await layer.loadRecords()).investments as Array<
      Record<string, unknown> & { holdings: Array<Record<string, unknown>> }
    >;
  return {
    layer,
    engine,
    investments,
    /** 이제부터 SQLite 쓰기 `writes` 번만 끝나고 앱이 죽는다. */
    die: (writes: number) => {
      dead = true;
      allowed = writes;
    },
    reopen: () => appDevice(userId, sqlite),
  };
}

const settle = async () => {
  for (let n = 0; n < 20; n += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

const ids = () => ({
  account: randomUUID(),
  holding1: randomUUID(),
  holding2: randomUUID(),
  cash: randomUUID(),
  portfolio: randomUUID(),
});

function accountsEnvelope(
  i: ReturnType<typeof ids>,
  edit: { quantity1?: number; name1?: string; quantity2?: number | null; principal?: number } = {}
) {
  const holdings = [
    {
      id: i.holding1,
      market: "KRX",
      ticker: "005930",
      name: edit.name1 ?? "삼성전자",
      quantity: edit.quantity1 ?? 10,
    },
  ];
  if (edit.quantity2 !== null) {
    holdings.push({
      id: i.holding2,
      market: "KRX",
      ticker: "000660",
      name: "SK하이닉스",
      quantity: edit.quantity2 ?? 5,
    });
  }
  return JSON.stringify({
    state: {
      investments: [
        {
          id: i.account,
          accountName: "연금",
          accountKind: "pension",
          principal: edit.principal ?? 1_000_000,
          color: "#00aa00",
          holdings,
          cashItems: [{ id: i.cash, label: "예수금", amount: 50_000 }],
        },
      ],
    },
    version: 6,
  });
}

describe("sync v2 client against the real handlers", () => {
  it("sends an edit saved just before the app died, and another device's pull does not undo it", async () => {
    const userId = await createTestUser();
    const i = ids();
    const a = await appDevice(userId);
    const b = device(userId);

    await a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i));
    expect(await a.engine.sync()).toBe("ok");
    expect(await b.engine.sync()).toBe("ok");

    // A 의 편집: 레코드 쓰기 하나만 끝나고 앱이 죽는다.
    a.die(1);
    void a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i, { quantity1: 12 }));
    await settle();

    // 그동안 B 는 다른 필드를 고친다.
    await b.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i, { principal: 2_000_000 }));
    expect(await b.engine.sync()).toBe("ok");

    // A 를 다시 열어 동기화한다.
    const reopened = await a.reopen();
    expect(await reopened.engine.sync()).toBe("ok");
    expect(await b.engine.sync()).toBe("ok");

    for (const d of [reopened, b]) {
      const [account] = await d.investments();
      expect(account?.principal).toBe(2_000_000);
      expect(account?.holdings).toContainEqual(
        expect.objectContaining({ id: i.holding1, quantity: 12 })
      );
    }
  });

  it("brings an old offline device back without losing either device's edits", async () => {
    const userId = await createTestUser();
    const i = ids();
    const b = device(userId);
    const a = device(userId);

    // B 가 만들고, A 가 받는다.
    await b.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i));
    expect(await b.engine.sync()).toBe("ok");
    expect(await a.engine.sync()).toBe("ok");
    expect((await a.investments())[0]?.holdings).toHaveLength(2);

    // A 는 오프라인에서 편집한다.
    a.online.value = false;
    await a.layer.saveStore(
      INVESTMENT_STORE,
      accountsEnvelope(i, { quantity1: 12, quantity2: 7, principal: 2_000_000 })
    );
    expect(await a.engine.sync()).toBe("retry");

    // 그동안 B 는 두 번째 종목을 지우고 첫 종목 이름을 고친다.
    await b.layer.saveStore(
      INVESTMENT_STORE,
      accountsEnvelope(i, { name1: "삼성전자우", quantity2: null })
    );
    expect(await b.engine.sync()).toBe("ok");

    // A 가 돌아온다.
    a.online.value = true;
    expect(await a.engine.sync()).toBe("ok");
    expect(await b.engine.sync()).toBe("ok");

    for (const d of [a, b]) {
      const [account] = await d.investments();
      expect(account?.principal).toBe(2_000_000);
      // 다른 필드를 고친 두 기기의 편집이 모두 남고, 지운 종목은 되살아나지 않는다.
      expect(account?.holdings).toEqual([
        expect.objectContaining({ id: i.holding1, quantity: 12, name: "삼성전자우" }),
      ]);
    }
    expect(a.layer.loadState().outbox).toEqual({});
  });

  it("keeps waiting edits when the server data was rebuilt (reset)", async () => {
    const userId = await createTestUser();
    const i = ids();
    const a = device(userId);
    await a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i));
    expect(await a.engine.sync()).toBe("ok");

    a.online.value = false;
    await a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i, { quantity1: 30 }));
    await a.engine.sync();
    // 서버가 다시 만들어져 기기 커서가 서버보다 앞선다.
    await a.layer.applySync((_local, state) => ({
      state: { ...state, cursor: encodeCursor({ s: 1_000_000 }) },
      changes: [],
      result: undefined,
    }));
    a.online.value = true;

    expect(await a.engine.sync()).toBe("ok");
    const fresh = device(userId);
    expect(await fresh.engine.sync()).toBe("ok");
    expect((await fresh.investments())[0]?.holdings[0]).toMatchObject({ quantity: 30 });
  });

  it("merges local data into the cloud and keeps cloud-only records", async () => {
    const userId = await createTestUser();
    const cloudIds = ids();
    const localIds = ids();
    const other = device(userId);
    await other.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(cloudIds));
    expect(await other.engine.sync()).toBe("ok");

    const local = device(userId, { cloud: false });
    await local.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(localIds));
    expect(local.layer.loadState().outbox).toEqual({});

    await mergeLocalIntoCloud(local.engine, local.layer);
    local.setCloud(true);

    expect((await local.investments()).map((a) => a.id).sort()).toEqual(
      [cloudIds.account, localIds.account].sort()
    );
    expect(await other.engine.sync()).toBe("ok");
    expect((await other.investments()).map((a) => a.id).sort()).toEqual(
      [cloudIds.account, localIds.account].sort()
    );
  });

  it("switches to local only after every waiting edit reached the server", async () => {
    const userId = await createTestUser();
    const i = ids();
    const a = device(userId);
    await a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i));
    a.online.value = false;

    await expect(finishCloudForLocal(a.engine, a.layer)).rejects.toThrow();
    expect(Object.keys(a.layer.loadState().outbox).length).toBeGreaterThan(0);

    a.online.value = true;
    await finishCloudForLocal(a.engine, a.layer);
    a.setCloud(false);

    expect(a.layer.loadState().outbox).toEqual({});
    expect((await a.investments())[0]?.id).toBe(i.account);
  });

  it("round-trips a backup made from device records, unknown fields included", async () => {
    const userId = await createTestUser();
    const i = ids();
    const a = device(userId);
    await a.layer.saveStore(INVESTMENT_STORE, accountsEnvelope(i));
    await a.layer.saveStore(
      PORTFOLIO_STORE,
      JSON.stringify({
        state: {
          portfolios: [
            {
              id: i.portfolio,
              name: "안정형",
              color: "#000000",
              note: "",
              accountIds: [i.account],
              driftMode: "relative",
              driftThresholdPercent: 5,
              goalAmount: null,
              growthStage: 0,
              goalHistory: [],
              allocations: [],
            },
          ],
        },
        version: 3,
      })
    );
    expect(await a.engine.sync()).toBe("ok");

    const backup = buildRecordBackup(await a.layer.loadRecords(), "tag");
    const parsed = parseBackupFile(JSON.parse(JSON.stringify(backup)));

    expect(parsed.kind).toBe("records");
    if (parsed.kind !== "records") return;
    expect(parsed.records.find((r) => r.type === "account")?.fields.portfolioId).toBe(i.portfolio);
  });
});
