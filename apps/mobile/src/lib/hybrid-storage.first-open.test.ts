// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 새 기기(이 계정의 저장 방식을 모르고 기기 기록도 없음)에서 처음 열 때. cloud 계정이면 기본값 local 로
 * 빈 화면("아직 화분이 없어요 · 0원")을 그리지 않고, 서버의 저장 방식을 먼저 확인해 첫 pull 을 받은 뒤
 * store 를 채운다. 확인하지 못하면(오프라인·시간 초과·서버 거절) 기다리지 않고 기기 기록으로 연다.
 * hybrid-storage 는 모드를 처음 읽을 때 고정하므로 테스트마다 모듈을 새로 불러온다.
 */

const ACCOUNT = "22222222-2222-4222-8222-222222222222";

const accountRecord = {
  type: "account",
  id: ACCOUNT,
  parentId: null,
  version: 2,
  changeSeq: "5",
  deletedAt: null,
  sortKey: "a0",
  fields: {
    accountName: "연금",
    country: "KR",
    accountKind: "pension",
    principal: 1_000,
    color: "#000000",
  },
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const pullResponse = (records: unknown[]) =>
  json({ protocol: 2, records, cursor: "c1", hasMore: false, reset: false });
const storageModeResponse = (storageMode: "cloud" | "local") =>
  json({ storageMode, chosen: true, inUse: true });

const urlOf = (input: unknown) => String(input instanceof Request ? input.url : input);

async function openFreshDevice() {
  vi.resetModules();
  const { activateAccount } = await import("./account-storage");
  await activateAccount("u1");
  const { createHybridStorage } = await import("./hybrid-storage");
  const { getStorageMode } = await import("./storage-mode");
  return { createHybridStorage, getStorageMode };
}

const investments = (raw: string | null) =>
  raw === null ? null : (JSON.parse(raw).state.investments as Array<{ id: string }>);

describe("hybrid storage on a device that has never opened this account", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits for the first pull of a cloud account instead of opening empty", async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = urlOf(input);
      if (url.includes("/api/me/storage-mode")) return storageModeResponse("cloud");
      if (url.includes("/api/sync/v2/pull")) return pullResponse([accountRecord]);
      return json({ results: [], cursor: "c1" });
    });
    const { createHybridStorage, getStorageMode } = await openFreshDevice();

    const raw = await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(investments(raw as string)?.map((a) => a.id)).toEqual([ACCOUNT]);
    expect(getStorageMode()).toBe("cloud");
  });

  it("opens with the device records when the server says the account is local", async () => {
    fetchMock.mockImplementation(async () => storageModeResponse("local"));
    const { createHybridStorage, getStorageMode } = await openFreshDevice();

    const raw = await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(raw).toBeNull();
    expect(getStorageMode()).toBe("local");
    expect(fetchMock.mock.calls.some(([input]) => urlOf(input).includes("/api/sync"))).toBe(false);
  });

  it("opens right away when offline", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    const { createHybridStorage, getStorageMode } = await openFreshDevice();

    const raw = await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(raw).toBeNull();
    expect(getStorageMode()).toBe("local");
  });

  it("stops waiting for the storage mode after the time limit", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(() => new Promise<Response>(() => undefined));
    const { createHybridStorage } = await openFreshDevice();
    const { FIRST_OPEN_MODE_WAIT_MS } = await import("./first-open-storage-mode");

    const read = createHybridStorage("investment-storage").getItem("investment-storage");
    await vi.advanceTimersByTimeAsync(FIRST_OPEN_MODE_WAIT_MS);

    await expect(read).resolves.toBeNull();
  });

  it("stops waiting for the first pull after the time limit", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(async (input: unknown) => {
      if (urlOf(input).includes("/api/me/storage-mode")) return storageModeResponse("cloud");
      return new Promise<Response>(() => undefined);
    });
    const { createHybridStorage } = await openFreshDevice();
    const { INITIAL_SYNC_WAIT_MS } = await import("./sync/record-sync");

    const read = createHybridStorage("investment-storage").getItem("investment-storage");
    await vi.advanceTimersByTimeAsync(INITIAL_SYNC_WAIT_MS);

    await expect(read).resolves.toBeNull();
  });

  it("opens when the server refuses to sync this app version (426)", async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      if (urlOf(input).includes("/api/me/storage-mode")) return storageModeResponse("cloud");
      return json({ error: "update_required" }, 426);
    });
    const { createHybridStorage } = await openFreshDevice();

    const raw = await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(raw).toBeNull();
  });

  it("does not ask the server when this device already knows the account's mode", async () => {
    localStorage.setItem("seedbook.storageMode", "local");
    fetchMock.mockImplementation(async () => storageModeResponse("cloud"));
    const { createHybridStorage, getStorageMode } = await openFreshDevice();

    await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(getStorageMode()).toBe("local");
  });

  it("leaves a device with its own records to the merge on mode sync", async () => {
    fetchMock.mockImplementation(async () => storageModeResponse("cloud"));
    const first = await openFreshDevice();
    // 저장 방식을 적지 않은 채 기기에 기록이 남은 기기 (local 로 쓰던 기기).
    localStorage.setItem("seedbook.storageMode", "local");
    await first
      .createHybridStorage("investment-storage")
      .setItem(
        "investment-storage",
        JSON.stringify({ state: { investments: [{ id: ACCOUNT, ...accountRecord.fields }] } })
      );
    localStorage.removeItem("seedbook.storageMode");
    fetchMock.mockClear();

    const { createHybridStorage, getStorageMode } = await openFreshDevice();
    const raw = await createHybridStorage("investment-storage").getItem("investment-storage");

    expect(investments(raw as string)?.map((a) => a.id)).toEqual([ACCOUNT]);
    expect(getStorageMode()).toBe("local");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
