import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { deleteNotice, listNotices, publishNotice } from "./notices";
import {
  hideNotifications,
  listNotificationInbox,
  markNotificationsRead,
} from "./notification-inbox";
import { registerPushDevice } from "./push-devices";
import { createTestSession, fakeSender, testToken } from "./push-test-fixtures";

const { db, createTestUser, close } = openTestDb();

// 공지는 모든 사용자의 것이라 이 파일에서 낸 공지는 끝에 지운다.
const published: string[] = [];
afterAll(async () => {
  if (published.length > 0) {
    await db.delete(schema.notice).where(inArray(schema.notice.id, published));
  }
  await close();
});

async function publish(
  input: Partial<Parameters<typeof publishNotice>[1]> = {},
  options: Partial<Parameters<typeof publishNotice>[2]> = {}
) {
  const result = await publishNotice(
    db,
    { title: "새 소식", body: "알림함을 열어 보세요.", url: null, push: false, ...input },
    { now: new Date(), sender: null, ...options }
  );
  published.push(result.id);
  return result;
}

async function setStorageMode(userId: string, storageMode: "local" | "cloud") {
  await db.insert(schema.userPreference).values({ userId, storageMode });
}

async function addAlert(userId: string, key: string, createdAt: Date) {
  await db.insert(schema.pushNotificationLog).values({
    userId,
    key,
    kind: "goal",
    date: createdAt.toISOString().slice(0, 10),
    createdAt,
    title: "연금",
    body: "평가금액이 목표에 닿았어요.",
    portfolioId: "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
  });
}

describe("notices in the inbox (real Postgres)", () => {
  it("shows a notice to local and cloud users alike, unread", async () => {
    const local = await createTestUser();
    const cloud = await createTestUser();
    await setStorageMode(local, "local");
    await setStorageMode(cloud, "cloud");
    const { id } = await publish({ url: "https://seedbook.boogie.ing/terms" });

    for (const userId of [local, cloud]) {
      const inbox = await listNotificationInbox(db, userId, { includeNotices: true });
      expect(inbox).toEqual({
        items: [
          {
            key: `notice:${id}`,
            kind: "notice",
            title: "새 소식",
            body: "알림함을 열어 보세요.",
            portfolioId: null,
            rebalancingId: null,
            url: "https://seedbook.boogie.ing/terms",
            createdAt: expect.any(String),
            read: false,
          },
        ],
        unread: 1,
        hasMore: false,
      });
    }
  });

  it("leaves notices out for old apps that do not ask for them", async () => {
    const userId = await createTestUser();
    await publish();
    expect(await listNotificationInbox(db, userId)).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
  });

  it("does not show notices published before the user signed up", async () => {
    await publish({}, { now: new Date(Date.now() - 1000) });
    const userId = await createTestUser();
    expect(await listNotificationInbox(db, userId, { includeNotices: true })).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
  });

  it("merges notices with asset alerts newest first and counts both as unread", async () => {
    const userId = await createTestUser();
    const { id } = await publish();
    await addAlert(userId, "goal:g1:1", new Date(Date.now() + 60_000));

    const inbox = await listNotificationInbox(db, userId, { includeNotices: true });
    expect(inbox.items.map((item) => item.key)).toEqual(["goal:g1:1", `notice:${id}`]);
    expect(inbox.unread).toBe(2);
  });

  it("marks a notice read for this user only", async () => {
    const me = await createTestUser();
    const other = await createTestUser();
    const { id } = await publish();

    await markNotificationsRead(db, me, [`notice:${id}`], new Date());
    await markNotificationsRead(db, me, [`notice:${id}`], new Date());

    const mine = await listNotificationInbox(db, me, { includeNotices: true });
    expect(mine.items.map((item) => item.read)).toEqual([true]);
    expect(mine.unread).toBe(0);
    expect((await listNotificationInbox(db, other, { includeNotices: true })).unread).toBe(1);
  });

  it("marks every notice and alert read with 'all'", async () => {
    const userId = await createTestUser();
    await publish();
    await publish();
    await addAlert(userId, "goal:g2:1", new Date());

    await markNotificationsRead(db, userId, "all", new Date());

    const inbox = await listNotificationInbox(db, userId, { includeNotices: true });
    expect(inbox.unread).toBe(0);
    expect(inbox.items.every((item) => item.read)).toBe(true);
  });

  it("ignores notice keys the user cannot see", async () => {
    const { id } = await publish({}, { now: new Date(Date.now() - 1000) });
    const userId = await createTestUser();
    await markNotificationsRead(db, userId, [`notice:${id}`, "notice:missing"], new Date());
    const reads = await db
      .select()
      .from(schema.noticeRead)
      .where(eq(schema.noticeRead.userId, userId));
    expect(reads).toEqual([]);
  });

  it("removes a deleted notice from every inbox", async () => {
    const userId = await createTestUser();
    const { id } = await publish();
    await markNotificationsRead(db, userId, [`notice:${id}`], new Date());

    expect(await deleteNotice(db, id)).toBe(true);
    expect(await deleteNotice(db, id)).toBe(false);
    expect((await listNotificationInbox(db, userId, { includeNotices: true })).items).toEqual([]);
  });

  it("hides a notice for this user only and counts it as read", async () => {
    const me = await createTestUser();
    const other = await createTestUser();
    const { id } = await publish();

    await hideNotifications(db, me, [`notice:${id}`], new Date());

    expect(await listNotificationInbox(db, me, { includeNotices: true })).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
    expect((await listNotificationInbox(db, other, { includeNotices: true })).unread).toBe(1);
  });

  it("hides a notice the user already read", async () => {
    const userId = await createTestUser();
    const { id } = await publish();
    await markNotificationsRead(db, userId, [`notice:${id}`], new Date());

    await hideNotifications(db, userId, [`notice:${id}`], new Date());

    expect((await listNotificationInbox(db, userId, { includeNotices: true })).items).toEqual([]);
  });

  it("hides every notice and alert with 'all' but still shows notices published later", async () => {
    const userId = await createTestUser();
    await publish();
    await addAlert(userId, "goal:g3:1", new Date());

    await hideNotifications(db, userId, "all", new Date());
    expect((await listNotificationInbox(db, userId, { includeNotices: true })).items).toEqual([]);

    const { id } = await publish();
    const inbox = await listNotificationInbox(db, userId, { includeNotices: true });
    expect(inbox.items.map((item) => item.key)).toEqual([`notice:${id}`]);
    expect(inbox.unread).toBe(1);
  });

  it("does not hide notices the user cannot see", async () => {
    const { id } = await publish({}, { now: new Date(Date.now() - 1000) });
    const userId = await createTestUser();
    await hideNotifications(db, userId, [`notice:${id}`], new Date());
    const reads = await db
      .select()
      .from(schema.noticeRead)
      .where(eq(schema.noticeRead.userId, userId));
    expect(reads).toEqual([]);
  });

  it("pages through notices and alerts together without gaps or repeats", async () => {
    const userId = await createTestUser();
    // 미래 시각의 공지는 다른 테스트 사용자에게도 보이니 몇 밀리초만 띄운다.
    const base = Date.now();
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ids.push((await publish({}, { now: new Date(base + i * 2) })).id);
      await addAlert(userId, `goal:page:${i}`, new Date(base + i * 2 + 1));
    }
    // 같은 시각 둘 — 키 순서로 가른다.
    await addAlert(userId, "goal:page:tie", new Date(base));

    const keys: string[] = [];
    let before: { createdAt: string; key: string } | undefined;
    for (let round = 0; round < 10; round++) {
      const page = await listNotificationInbox(db, userId, {
        includeNotices: true,
        before,
        limit: 2,
      });
      keys.push(...page.items.map((item) => item.key));
      const last = page.items.at(-1);
      if (!page.hasMore || !last) break;
      before = { createdAt: last.createdAt, key: last.key };
    }

    const all = await listNotificationInbox(db, userId, { includeNotices: true });
    const mine = all.items.map((item) => item.key);
    expect(keys).toEqual(mine);
    expect(mine).toEqual(
      expect.arrayContaining([...ids.map((id) => `notice:${id}`), "goal:page:tie"])
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("lists recent notices with their read count", async () => {
    const userId = await createTestUser();
    const { id } = await publish({ title: "목록 확인" });
    await markNotificationsRead(db, userId, [`notice:${id}`], new Date());
    const listed = (await listNotices(db, 100)).find((notice) => notice.id === id);
    expect(listed).toMatchObject({ title: "목록 확인", push: false, reads: 1 });
  });
});

describe("notice push (real Postgres)", () => {
  async function device(kinds: ("goal" | "notice")[]) {
    const userId = await createTestUser();
    const token = testToken();
    await registerPushDevice(
      db,
      { userId, sessionId: await createTestSession(db, userId) },
      { token, platform: "ios", appId: "ing.boogie.seedbook", environment: "production", kinds },
      new Date()
    );
    return token;
  }

  it("sends to devices registered for notices only, with a short body and the notice id", async () => {
    const forNotices = await device(["notice"]);
    const oldApp = await device(["goal"]);
    const { sender, sent } = fakeSender();

    const result = await publish({ push: true, body: "첫 줄이에요.\n둘째 줄이에요." }, { sender });

    const mine = sent.filter((s) => [forNotices, oldApp].includes(s.target.token));
    expect(mine).toEqual([
      {
        target: expect.objectContaining({ token: forNotices }),
        message: {
          title: "새 소식",
          body: "첫 줄이에요. 둘째 줄이에요.",
          data: { kind: "notice", noticeId: result.id },
        },
      },
    ]);
    const [row] = await db.select().from(schema.notice).where(eq(schema.notice.id, result.id));
    expect(row).toMatchObject({ push: true, pushedAt: expect.any(Date) });
  });

  it("removes devices APNs reports as unregistered", async () => {
    const token = await device(["notice"]);
    const { sender } = fakeSender([token]);
    await publish({ push: true }, { sender });
    const rows = await db
      .select()
      .from(schema.pushDevice)
      .where(eq(schema.pushDevice.token, token));
    expect(rows).toEqual([]);
  });
});
