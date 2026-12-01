import { type Database, schema } from "@seedbook/database";
import {
  INBOX_LIMIT,
  type InboxNotification,
  NOTIFICATION_KINDS,
  type NotificationInbox,
  type NotificationItem,
  type NotificationKind,
  notificationMessage,
  plantNotificationLabel,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";
import { and, count, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";

/**
 * 알림함 (`/api/me/notifications`). 보낸 푸시 기록(`push_notification_log`)을 읽는다 — stock-crawler 가 보낼 때
 * 알림 하나마다 문구·열 화면을 남긴다 (`sendDailyNotifications`). 문구가 없는 행(알림함 전에 보낸 것)은 뺀다.
 */

const isKind = (value: string): value is NotificationKind =>
  (NOTIFICATION_KINDS as readonly string[]).includes(value);

export async function listNotificationInbox(
  db: Database,
  userId: string
): Promise<NotificationInbox> {
  const l = schema.pushNotificationLog;
  const shown = and(eq(l.userId, userId), isNotNull(l.title), isNotNull(l.body));
  const [rows, [unread]] = await Promise.all([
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
  ]);
  const items = rows.flatMap((row): InboxNotification[] =>
    isKind(row.kind) && row.title !== null && row.body !== null
      ? [
          {
            key: row.key,
            kind: row.kind,
            title: row.title,
            body: row.body,
            portfolioId: row.portfolioId,
            rebalancingId: row.rebalancingId,
            createdAt: row.createdAt.toISOString(),
            read: row.readAt !== null,
          },
        ]
      : []
  );
  return { items, unread: unread?.n ?? 0 };
}

/** 읽음으로 표시한다 — 주어진 키들 또는 전부. 이미 읽은 것은 그대로. */
export async function markNotificationsRead(
  db: Database,
  userId: string,
  keys: readonly string[] | "all",
  now: Date
): Promise<void> {
  const l = schema.pushNotificationLog;
  if (keys !== "all" && keys.length === 0) return;
  await db
    .update(l)
    .set({ readAt: now })
    .where(
      and(
        eq(l.userId, userId),
        isNull(l.readAt),
        keys === "all" ? undefined : inArray(l.key, [...keys])
      )
    );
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
  const portfolioId = portfolio?.id ?? "sample";
  const rebalancingId = rebalancing?.id ?? "sample";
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
