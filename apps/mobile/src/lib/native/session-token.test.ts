import { describe, expect, it, vi } from "vitest";
import {
  createPreviewSessionTokenStore,
  createSessionTokenStore,
  SESSION_TOKEN_KEY,
  type SecureStoragePlugin,
} from "./session-token";

function fakeSecureStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const plugin: SecureStoragePlugin = {
    get: vi.fn(async ({ key }) => ({ value: values.get(key) ?? null })),
    set: vi.fn(async ({ key, value }) => {
      values.set(key, value);
    }),
    remove: vi.fn(async ({ key }) => {
      values.delete(key);
    }),
  };
  return { plugin, values };
}

describe("createSessionTokenStore", () => {
  it("has no token without the native plugin (browser, older app)", async () => {
    const store = createSessionTokenStore(async () => null);

    await store.save("tok.sig");

    expect(await store.read()).toBeNull();
  });

  it("reads the token kept in secure storage", async () => {
    const { plugin } = fakeSecureStorage({ [SESSION_TOKEN_KEY]: "tok.sig" });
    const store = createSessionTokenStore(async () => ({ plugin }));

    expect(await store.read()).toBe("tok.sig");
  });

  it("reads secure storage once and serves later reads from memory", async () => {
    const { plugin } = fakeSecureStorage({ [SESSION_TOKEN_KEY]: "tok.sig" });
    const store = createSessionTokenStore(async () => ({ plugin }));

    await store.read();
    await store.read();

    expect(plugin.get).toHaveBeenCalledTimes(1);
  });

  it("saves to secure storage and serves the new token right away", async () => {
    const { plugin, values } = fakeSecureStorage();
    const store = createSessionTokenStore(async () => ({ plugin }));

    await store.save("new.sig");

    expect(await store.read()).toBe("new.sig");
    expect(values.get(SESSION_TOKEN_KEY)).toBe("new.sig");
  });

  it("clears both memory and secure storage", async () => {
    const { plugin, values } = fakeSecureStorage({ [SESSION_TOKEN_KEY]: "tok.sig" });
    const store = createSessionTokenStore(async () => ({ plugin }));
    await store.read();

    await store.clear();

    expect(await store.read()).toBeNull();
    expect(values.has(SESSION_TOKEN_KEY)).toBe(false);
  });

  it("treats a failing secure storage read as no token", async () => {
    const { plugin } = fakeSecureStorage();
    vi.mocked(plugin.get).mockRejectedValue(new Error("keychain locked"));
    const store = createSessionTokenStore(async () => ({ plugin }));

    expect(await store.read()).toBeNull();
  });

  it("keeps using the token in memory when saving to secure storage fails", async () => {
    const { plugin } = fakeSecureStorage();
    vi.mocked(plugin.set).mockRejectedValue(new Error("disk full"));
    const store = createSessionTokenStore(async () => ({ plugin }));

    await store.save("new.sig");

    expect(await store.read()).toBe("new.sig");
  });
  it("reads through a Capacitor plugin proxy that turns every property, even then, into a native call", async () => {
    const { plugin } = fakeSecureStorage({ [SESSION_TOKEN_KEY]: "tok.sig" });
    // registerPlugin() 의 Proxy 처럼 `then` 도 메서드 래퍼다 — 콜백을 부르지 않고 거부된 promise 를 돌려준다.
    const proxy = new Proxy(plugin, {
      get: (target, prop) =>
        prop === "then"
          ? () => Promise.reject(new Error('"SeedbookSecureStorage.then()" is not implemented'))
          : Reflect.get(target, prop),
    });
    const store = createSessionTokenStore(async () => ({ plugin: proxy }));

    expect(await store.read()).toBe("tok.sig");
  });
});

describe("createPreviewSessionTokenStore (copy studio preview, dev)", () => {
  function memory() {
    const map = new Map<string, string>();
    return {
      map,
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    };
  }

  it("is always on and keeps the token in the given storage", async () => {
    const storage = memory();
    const store = createPreviewSessionTokenStore(storage);

    await store.save("token-1");

    expect(store.enabled()).toBe(true);
    expect(await store.read()).toBe("token-1");
    expect([...storage.map.values()]).toEqual(["token-1"]);
  });

  it("forgets the token when cleared", async () => {
    const store = createPreviewSessionTokenStore(memory());
    await store.save("token-1");

    await store.clear();

    expect(await store.read()).toBeNull();
  });
});
