import { copyText, registerBundledCopy, resetCopyForTests } from "@seedbook/domain/copy-runtime";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveCopy, LIVE_COPY_STORAGE_PREFIX } from "./live-copy";

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

const KEY = `${LIVE_COPY_STORAGE_PREFIX}ko`;

describe("live copy", () => {
  beforeEach(() => {
    resetCopyForTests();
    registerBundledCopy("ko", { common_cancel: "취소" });
  });

  it("applies the stored copy before asking the server", () => {
    const storage = memoryStorage({
      [KEY]: JSON.stringify({ locale: "ko", version: "v1", texts: { common_cancel: "그만" } }),
    });
    const live = createLiveCopy({ storage, fetchCopy: vi.fn() });

    live.restore();

    expect(copyText("common_cancel")).toBe("그만");
  });

  it("ignores a broken stored copy", () => {
    const storage = memoryStorage({ [KEY]: "{not json" });
    const live = createLiveCopy({ storage, fetchCopy: vi.fn() });

    live.restore();

    expect(copyText("common_cancel")).toBe("취소");
  });

  it("applies and stores a new copy from the server", async () => {
    const storage = memoryStorage();
    const fetchCopy = vi.fn(async () =>
      json({ locale: "ko", version: "v2", texts: { common_cancel: "그만두기" } })
    );
    const live = createLiveCopy({ storage, fetchCopy });

    await expect(live.refresh()).resolves.toBe("updated");

    expect(copyText("common_cancel")).toBe("그만두기");
    expect(JSON.parse(storage.map.get(KEY) ?? "{}").version).toBe("v2");
  });

  it("sends the version it has and keeps the copy on 304", async () => {
    const storage = memoryStorage({
      [KEY]: JSON.stringify({ locale: "ko", version: "v1", texts: { common_cancel: "그만" } }),
    });
    const fetchCopy = vi.fn(async () => new Response(null, { status: 304 }));
    const live = createLiveCopy({ storage, fetchCopy });
    live.restore();

    await expect(live.refresh()).resolves.toBe("unchanged");

    expect(fetchCopy).toHaveBeenCalledWith("ko", "v1");
    expect(copyText("common_cancel")).toBe("그만");
  });

  it("keeps the current copy when the request fails", async () => {
    const storage = memoryStorage();
    const live = createLiveCopy({
      storage,
      fetchCopy: async () => {
        throw new TypeError("offline");
      },
    });

    await expect(live.refresh()).resolves.toBe("failed");

    expect(copyText("common_cancel")).toBe("취소");
  });

  it("ignores a response that is not a copy table", async () => {
    const storage = memoryStorage();
    const live = createLiveCopy({ storage, fetchCopy: async () => json({ texts: 3 }) });

    await expect(live.refresh()).resolves.toBe("failed");

    expect(storage.map.size).toBe(0);
  });

  it("does not ask twice at the same time", async () => {
    let resolve: (response: Response) => void = () => {};
    const fetchCopy = vi.fn(() => new Promise<Response>((done) => (resolve = done)));
    const live = createLiveCopy({ storage: memoryStorage(), fetchCopy });

    const first = live.refresh();
    const second = live.refresh();
    resolve(new Response(null, { status: 304 }));

    await Promise.all([first, second]);
    expect(fetchCopy).toHaveBeenCalledTimes(1);
  });
});
