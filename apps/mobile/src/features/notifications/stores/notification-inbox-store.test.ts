import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import type { InboxNotification } from "@seedbook/domain/notifications";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationInboxStore } from "./notification-inbox-store";

const item = (
  key: string,
  read = false,
  createdAt = "2026-11-27T07:50:00.000Z"
): InboxNotification => ({
  key,
  kind: "goal",
  title: `제목 ${key}`,
  body: "본문",
  portfolioId: "p1",
  rebalancingId: null,
  url: null,
  createdAt,
  read,
});

let inbox: { items: InboxNotification[]; unread: number; hasMore?: boolean };
const posts: unknown[] = [];
const gets: string[] = [];

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  useNotificationInboxStore.setState({
    items: [],
    unread: 0,
    hasMore: false,
    status: "idle",
    more: "idle",
  });
  inbox = { items: [item("a"), item("b", true)], unread: 1 };
  posts.length = 0;
  gets.length = 0;
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") {
      gets.push(url);
      return Response.json(inbox);
    }
    posts.push({ url, body: JSON.parse(String(init?.body)) });
    return Response.json({ ok: true });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("notification inbox store", () => {
  it("loads the alerts and the unread count from the server", async () => {
    await useNotificationInboxStore.getState().load();

    const state = useNotificationInboxStore.getState();
    expect(state.status).toBe("ready");
    expect(state.items.map((i) => i.key)).toEqual(["a", "b"]);
    expect(state.unread).toBe(1);
  });

  it("asks for notices too (old apps that do not ask get asset alerts only)", async () => {
    await useNotificationInboxStore.getState().load();

    expect(gets).toEqual(["/api/me/notifications?include=notice"]);
  });

  it("marks one alert read right away and tells the server", async () => {
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().markRead(["a"]);

    const state = useNotificationInboxStore.getState();
    expect(state.items.find((i) => i.key === "a")?.read).toBe(true);
    expect(state.unread).toBe(0);
    expect(posts).toEqual([{ url: "/api/me/notifications/read", body: { keys: ["a"] } }]);
  });

  it("does not call the server for alerts already read", async () => {
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().markRead(["b"]);

    expect(posts).toEqual([]);
  });

  it("marks everything read", async () => {
    inbox = { items: [item("a"), item("c")], unread: 5 };
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().markAllRead();

    const state = useNotificationInboxStore.getState();
    expect(state.items.every((i) => i.read)).toBe(true);
    expect(state.unread).toBe(0);
    expect(posts).toEqual([{ url: "/api/me/notifications/read", body: { all: true } }]);
  });

  it("keeps what it had when the server cannot be reached", async () => {
    await useNotificationInboxStore.getState().load();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });

    await useNotificationInboxStore.getState().load();

    const state = useNotificationInboxStore.getState();
    expect(state.items).toHaveLength(2);
    expect(state.status).toBe("ready");
  });

  it("reports an error when nothing could be loaded", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));

    await useNotificationInboxStore.getState().load();

    expect(useNotificationInboxStore.getState().status).toBe("error");
  });

  it("loads the next page after the last alert and appends it", async () => {
    inbox = { items: [item("a"), item("b", true)], unread: 2, hasMore: true };
    await useNotificationInboxStore.getState().load();
    expect(useNotificationInboxStore.getState().hasMore).toBe(true);
    inbox = { items: [item("c", false, "2026-11-20T07:50:00.000Z")], unread: 2, hasMore: false };

    await useNotificationInboxStore.getState().loadMore();

    const state = useNotificationInboxStore.getState();
    expect(gets.at(-1)).toBe(
      `/api/me/notifications?include=notice&before=${encodeURIComponent("2026-11-27T07:50:00.000Z_b")}`
    );
    expect(state.items.map((i) => i.key)).toEqual(["a", "b", "c"]);
    expect(state.hasMore).toBe(false);
  });

  it("does not ask for more when the server said there is no more", async () => {
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().loadMore();

    expect(gets).toHaveLength(1);
  });

  it("keeps the loaded alerts and reports an error when the next page fails", async () => {
    inbox = { items: [item("a")], unread: 1, hasMore: true };
    await useNotificationInboxStore.getState().load();
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));

    await useNotificationInboxStore.getState().loadMore();

    const state = useNotificationInboxStore.getState();
    expect(state.items.map((i) => i.key)).toEqual(["a"]);
    expect(state.more).toBe("error");
    expect(state.hasMore).toBe(true);
  });

  it("removes hidden alerts right away, lowers the unread count and tells the server", async () => {
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().hide(["a", "b"]);

    const state = useNotificationInboxStore.getState();
    expect(state.items).toEqual([]);
    expect(state.unread).toBe(0);
    expect(posts).toEqual([{ url: "/api/me/notifications/hide", body: { keys: ["a", "b"] } }]);
  });

  it("sends many hidden keys in batches the server accepts", async () => {
    inbox = {
      items: Array.from({ length: 60 }, (_, i) => item(`k${i}`, true)),
      unread: 0,
    };
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().hide(inbox.items.map((i) => i.key));

    expect(posts.map((p) => (p as { body: { keys: string[] } }).body.keys.length)).toEqual([
      50, 10,
    ]);
  });

  it("hides everything", async () => {
    inbox = { items: [item("a"), item("c")], unread: 5, hasMore: true };
    await useNotificationInboxStore.getState().load();

    await useNotificationInboxStore.getState().hideAll();

    const state = useNotificationInboxStore.getState();
    expect(state.items).toEqual([]);
    expect(state.unread).toBe(0);
    expect(state.hasMore).toBe(false);
    expect(posts).toEqual([{ url: "/api/me/notifications/hide", body: { all: true } }]);
  });
});
