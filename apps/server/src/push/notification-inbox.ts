import { type Database, schema } from "@seedbook/database";
import {
  INBOX_LIMIT,
  type InboxNotification,
  NOTICE_KIND,
  NOTIFICATION_KINDS,
  type NotificationInbox,
  type NotificationItem,
  type NotificationKind,
  noticeIdOfInboxKey,
  noticeInboxKey,
  noticeUrl,
  notificationMessage,
  plantNotificationLabel,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, notExists, sql } from "drizzle-orm";

const NIL_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * 알림함 (`/api/me/notifications`). 두 곳을 합쳐 최신순으로 보여 준다:
 *
 * - 자산 알림 기록(`push_notification_log`) — 서버 스케줄러가 cloud 사용자에게 남긴 목표·비중·리밸런싱 알림
 *   (`sendDailyNotifications`, 알림 하나마다 문구·열 화면). 문구가 없는 행(알림함 전에 보낸 것)은 뺀다.
 * - 공지(`notice`) — 가입한 뒤 낸 것, 저장 방식과 상관없이. 읽음은 `notice_read`. 공지를 아는 앱만 달라고 한다
 *   (`includeNotices`, 옛 앱은 모르는 종류를 버리는데 읽지 않은 수에 세면 벨만 켜진다).
 */

const isKind = (value: string): value is NotificationKind =>
  (NOTIFICATION_KINDS as readonly string[]).includes(value);

export async function listNotificationInbox(
  db: Database,
  userId: string,
  options: { includeNotices?: boolean } = {}
): Promise<NotificationInbox> {
  const l = schema.pushNotificationLog;
  const shown = and(eq(l.userId, userId), isNotNull(l.title), isNotNull(l.body));
  const [rows, [unread], notices] = await Promise.all([
    db
      .select({
        key: l.key,
        kind: l.kind,
        title: l.title,
        body: l.body,
        portfolioId: l.portfolioId,
        rebalancingId: l.rebalancingId,
        createdAt: l.createdAt,
        readAt: l.readAt,
      })
      .from(l)
      .where(shown)
      .orderBy(desc(l.createdAt), desc(l.key))
      .limit(INBOX_LIMIT),
    db
      .select({ n: count() })
      .from(l)
      .where(and(shown, isNull(l.readAt))),
    options.includeNotices ? listNotices(db, userId) : { items: [], unread: 0 },
  ]);
  const alerts = rows.flatMap((row): InboxNotification[] =>
    isKind(row.kind) && row.title !== null && row.body !== null
      ? [
          {
            key: row.key,
            kind: row.kind,
            title: row.title,
            body: row.body,
            portfolioId: row.portfolioId,
            rebalancingId: row.rebalancingId,
            url: null,
            createdAt: row.createdAt.toISOString(),
            read: row.readAt !== null,
          },
        ]
      : []
  );
  const items = [...alerts, ...notices.items]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.key.localeCompare(a.key))
    .slice(0, INBOX_LIMIT);
  return { items, unread: (unread?.n ?? 0) + notices.unread };
}

/** 이 사용자에게 보이는 공지 — 가입한 뒤 낸 것. */
function visibleNotices(userId: string) {
  const n = schema.notice;
  const u = schema.user;
  return gte(n.publishedAt, sql`(select ${u.createdAt} from ${u} where ${u.id} = ${userId})`);
}

function unreadBy(userId: string) {
  const n = schema.notice;
  const r = schema.noticeRead;
  return notExists(
    sql`(select 1 from ${r} where ${r.noticeId} = ${n.id} and ${r.userId} = ${userId})`
  );
}

async function listNotices(db: Database, userId: string): Promise<NotificationInbox> {
  const n = schema.notice;
  const r = schema.noticeRead;
  const [rows, [unread]] = await Promise.all([
    db
      .select({
        id: n.id,
        title: n.title,
        body: n.body,
        url: n.url,
        publishedAt: n.publishedAt,
        readAt: r.readAt,
      })
      .from(n)
      .leftJoin(r, and(eq(r.noticeId, n.id), eq(r.userId, userId)))
      .where(visibleNotices(userId))
      .orderBy(desc(n.publishedAt), desc(n.id))
      .limit(INBOX_LIMIT),
    db
      .select({ n: count() })
      .from(n)
      .where(and(visibleNotices(userId), unreadBy(userId))),
  ]);
  return {
    items: rows.map((row) => ({
      key: noticeInboxKey(row.id),
      kind: NOTICE_KIND,
      title: row.title,
      body: row.body,
      portfolioId: null,
      rebalancingId: null,
      url: noticeUrl(row.url),
      createdAt: row.publishedAt.toISOString(),
      read: row.readAt !== null,
    })),
    unread: unread?.n ?? 0,
  };
}

/** 읽음으로 표시한다 — 주어진 키들(자산 알림·공지 `notice:<id>`) 또는 전부. 이미 읽은 것은 그대로. */
export async function markNotificationsRead(
  db: Database,
  userId: string,
  keys: readonly string[] | "all",
  now: Date
): Promise<void> {
  const l = schema.pushNotificationLog;
  if (keys !== "all" && keys.length === 0) return;
  const noticeIds = keys === "all" ? "all" : keys.flatMap((key) => noticeIdOfInboxKey(key) ?? []);
  const alertKeys = keys === "all" ? "all" : keys.filter((key) => noticeIdOfInboxKey(key) === null);

  if (alertKeys === "all" || alertKeys.length > 0) {
    await db
      .update(l)
      .set({ readAt: now })
      .where(
        and(
          eq(l.userId, userId),
          isNull(l.readAt),
          alertKeys === "all" ? undefined : inArray(l.key, alertKeys)
        )
      );
  }
  if (noticeIds === "all" || noticeIds.length > 0) {
    const n = schema.notice;
    const visible = await db
      .select({ id: n.id })
      .from(n)
      .where(
        and(
          visibleNotices(userId),
          unreadBy(userId),
          noticeIds === "all" ? undefined : inArray(n.id, noticeIds)
        )
      );
    if (visible.length > 0) {
      await db
        .insert(schema.noticeRead)
        .values(visible.map(({ id }) => ({ userId, noticeId: id, readAt: now })))
        .onConflictDoNothing();
    }
  }
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * 개발용 예시 알림 — 종류마다 하나씩, 읽지 않은 채로 알림함에 넣는다 (`POST /api/dev/notifications`, dev 서버
 * 전용). 문구는 실제 알림과 같은 함수로 만들고, 눌렀을 때는 이 사용자의 첫 포트폴리오·리밸런싱을 연다 (없으면 홈).
 */
export async function addSampleNotifications(
  db: Database,
  userId: string,
  now: Date
): Promise<void> {
  const p = schema.portfolio;
  const r = schema.rebalancing;
  const ra = schema.rebalancingAccount;
  const [[portfolio], [rebalancing]] = await Promise.all([
    db
      .select({ id: p.id, name: p.name })
      .from(p)
      .where(and(eq(p.userId, userId), isNull(p.deletedAt)))
      .limit(1),
    db
      .select({ id: r.id, accountName: ra.accountName })
      .from(r)
      .leftJoin(ra, and(eq(ra.rebalancingId, r.id), isNull(ra.deletedAt)))
      .where(and(eq(r.userId, userId), isNull(r.deletedAt)))
      .limit(1),
  ]);
  // copy-ignore: dev 예시 알림 데이터 (POST /api/dev/notifications)
  const sampleLabel = "예시 식물";
  const label = portfolio ? plantNotificationLabel(portfolio.name) : sampleLabel;
  // 없으면 아무것도 가리키지 않는 uuid (알림 표의 화면 링크 칸이 uuid 다).
  const portfolioId = portfolio?.id ?? NIL_UUID;
  const rebalancingId = rebalancing?.id ?? NIL_UUID;
  const items: NotificationItem[] = [
    { kind: "goal", portfolioId, goal: { label, goalAmount: 10_000_000, growthStage: 1 } },
    {
      kind: "drift",
      portfolioId,
      drift: {
        label,
        days: 3,
        // copy-ignore: dev 예시 알림 데이터 (POST /api/dev/notifications)
        worstName: "삼성전자",
        worstDriftPercent: 6.2,
        worstActualPercent: 36.2,
        driftMode: "absolute",
        thresholdPercent: 5,
      },
    },
    {
      kind: "rebalancing",
      rebalancingId,
      rebalancing: {
        // copy-ignore: dev 예시 알림 데이터 (POST /api/dev/notifications)
        label: rebalancing?.accountName || "예시 계좌",
        days: REBALANCING_REMINDER_DAYS,
        remaining: 2,
      },
    },
  ];
  const stamp = now.getTime();
  await db.insert(schema.pushNotificationLog).values(
    items.map((item, i) => {
      const message = notificationMessage([item]);
      const createdAt = new Date(stamp - i * 26 * HOUR_MS);
      return {
        userId,
        key: `dev-sample:${item.kind}:${stamp}`,
        kind: item.kind,
        date: createdAt.toISOString().slice(0, 10),
        createdAt,
        title: message?.title ?? item.kind,
        body: message?.body ?? "",
        portfolioId: message?.data.portfolioId ?? null,
        rebalancingId: message?.data.rebalancingId ?? null,
      };
    })
  );
}

/**
 * 개발용 예시 공지 — 읽지 않은 공지 하나를 낸다 (`POST /api/dev/notifications` `{ kind: "notice" }`, dev 서버 전용).
 * 공지는 모든 사용자의 것이라 이 dev DB 의 다른 시나리오 사용자에게도 보인다. 푸시는 보내지 않는다.
 */
export async function addSampleNotice(db: Database, now: Date): Promise<void> {
  await db.insert(schema.notice).values({
    id: `dev-sample-${now.getTime()}`,
    // copy-ignore: dev 예시 공지 데이터 (POST /api/dev/notifications)
    title: "씨드북 새 소식",
    // copy-ignore: dev 예시 공지 데이터 (POST /api/dev/notifications)
    body: "알림함에서 공지를 볼 수 있어요.\n공지는 저장 위치와 상관없이 모두에게 보여요.",
    url: "https://seedbook.boogie.ing/terms",
    publishedAt: now,
    createdAt: now,
  });
}
