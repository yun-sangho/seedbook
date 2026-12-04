import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  addSampleNotifications,
  hideNotifications,
  listNotificationInbox,
  markNotificationsRead,
} from "./notification-inbox";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

async function logged(
  userId: string,
  key: string,
  {
    createdAt,
    title = `제목 ${key}`,
    readAt = null,
  }: { createdAt: string; title?: string | null; readAt?: Date | null }
) {
  await db.insert(schema.pushNotificationLog).values({
    userId,
    key,
    kind: "goal",
    date: createdAt.slice(0, 10),
    createdAt: new Date(createdAt),
    title,
    body: title === null ? null : `본문 ${key}`,
    portfolioId: "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
    rebalancingId: null,
    readAt,
  });
}

describe("notification inbox (real Postgres)", () => {
  it("lists the user's alerts newest first with the unread count", async () => {
    const userId = await createTestUser();
    const other = await createTestUser();
    await logged(userId, "old", { createdAt: "2026-11-20T07:50:00Z", readAt: new Date() });
    await logged(userId, "new", { createdAt: "2026-11-27T07:50:00Z" });
    await logged(other, "theirs", { createdAt: "2026-11-27T07:50:00Z" });

    expect(await listNotificationInbox(db, userId)).toEqual({
      items: [
        {
          key: "new",
          kind: "goal",
          title: "제목 new",
          body: "본문 new",
          portfolioId: "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
          rebalancingId: null,
          url: null,
          createdAt: "2026-11-27T07:50:00.000Z",
          read: false,
        },
        expect.objectContaining({ key: "old", read: true }),
      ],
      unread: 1,
      hasMore: false,
    });
  });

  it("leaves out alerts sent before the inbox kept their text", async () => {
    const userId = await createTestUser();
    await logged(userId, "before-inbox", { createdAt: "2026-11-20T07:50:00Z", title: null });

    expect(await listNotificationInbox(db, userId)).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
  });

  it("marks only the given alerts of this user as read", async () => {
    const userId = await createTestUser();
    const other = await createTestUser();
    await logged(userId, "a", { createdAt: "2026-11-26T07:50:00Z" });
    await logged(userId, "b", { createdAt: "2026-11-27T07:50:00Z" });
    await logged(other, "a", { createdAt: "2026-11-27T07:50:00Z" });

    await markNotificationsRead(db, userId, ["a"], new Date());

    const mine = await listNotificationInbox(db, userId);
    expect(mine.items.map((i) => [i.key, i.read])).toEqual([
      ["b", false],
      ["a", true],
    ]);
    expect((await listNotificationInbox(db, other)).unread).toBe(1);
  });

  it("marks everything read", async () => {
    const userId = await createTestUser();
    await logged(userId, "a", { createdAt: "2026-11-26T07:50:00Z" });
    await logged(userId, "b", { createdAt: "2026-11-27T07:50:00Z" });

    await markNotificationsRead(db, userId, "all", new Date());

    expect((await listNotificationInbox(db, userId)).unread).toBe(0);
  });
});

describe("inbox paging (real Postgres)", () => {
  it("returns the next page after a cursor and says when more remain", async () => {
    const userId = await createTestUser();
    await logged(userId, "a", { createdAt: "2026-11-25T07:50:00Z" });
    await logged(userId, "b", { createdAt: "2026-11-26T07:50:00Z" });
    await logged(userId, "c", { createdAt: "2026-11-27T07:50:00Z" });

    const first = await listNotificationInbox(db, userId, { limit: 2 });
    expect(first.items.map((i) => i.key)).toEqual(["c", "b"]);
    expect(first.hasMore).toBe(true);

    const second = await listNotificationInbox(db, userId, {
      limit: 2,
      before: { createdAt: "2026-11-26T07:50:00.000Z", key: "b" },
    });
    expect(second.items.map((i) => i.key)).toEqual(["a"]);
    expect(second.hasMore).toBe(false);
    expect(second.unread).toBe(3);
  });

  it("breaks ties at the same time by key", async () => {
    const userId = await createTestUser();
    await logged(userId, "x:1", { createdAt: "2026-11-27T07:50:00Z" });
    await logged(userId, "x:2", { createdAt: "2026-11-27T07:50:00Z" });

    const page = await listNotificationInbox(db, userId, {
      before: { createdAt: "2026-11-27T07:50:00.000Z", key: "x:2" },
    });
    expect(page.items.map((i) => i.key)).toEqual(["x:1"]);
  });
});

describe("hiding alerts (real Postgres)", () => {
  it("hides the given alerts of this user, keeping the row so the alert is not sent again", async () => {
    const userId = await createTestUser();
    const other = await createTestUser();
    await logged(userId, "a", { createdAt: "2026-11-26T07:50:00Z" });
    await logged(userId, "b", { createdAt: "2026-11-27T07:50:00Z" });
    await logged(other, "a", { createdAt: "2026-11-27T07:50:00Z" });

    await hideNotifications(db, userId, ["a"], new Date());

    const mine = await listNotificationInbox(db, userId);
    expect(mine.items.map((i) => i.key)).toEqual(["b"]);
    expect(mine.unread).toBe(1);
    expect((await listNotificationInbox(db, other)).items).toHaveLength(1);
    const rows = await db
      .select({ key: schema.pushNotificationLog.key })
      .from(schema.pushNotificationLog)
      .where(eq(schema.pushNotificationLog.userId, userId));
    expect(rows).toHaveLength(2);
  });

  it("hides everything", async () => {
    const userId = await createTestUser();
    await logged(userId, "a", { createdAt: "2026-11-26T07:50:00Z" });
    await logged(userId, "b", { createdAt: "2026-11-27T07:50:00Z" });

    await hideNotifications(db, userId, "all", new Date());

    expect(await listNotificationInbox(db, userId)).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
  });
});

describe("sample alerts for development", () => {
  it("adds one unread alert of each kind, opening the user's own portfolio", async () => {
    const userId = await createTestUser();
    const portfolioId = randomUUID();
    await db.insert(schema.portfolio).values({
      id: portfolioId,
      userId,
      name: "연금",
      color: "#111",
      changeSeq: 1,
      sortKey: "a0",
    });

    await addSampleNotifications(db, userId, new Date("2026-11-27T07:50:00Z"));

    const { items, unread } = await listNotificationInbox(db, userId);
    expect(unread).toBe(3);
    expect(items.map((i) => i.kind).sort()).toEqual(["drift", "goal", "rebalancing"]);
    expect(items.find((i) => i.kind === "goal")).toMatchObject({
      title: "연금",
      portfolioId,
    });
  });
});
