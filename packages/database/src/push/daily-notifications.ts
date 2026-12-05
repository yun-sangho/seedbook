import { type SnapshotPrice, snapshotPriceKey } from "@seedbook/domain/account-snapshot-values";
import { kstDateString } from "@seedbook/domain/kst";
import {
  driftNotificationKey,
  driftNotificationsOn,
  dueDriftDays,
  goalNotificationKey,
  isQuietHour,
  kstDaysBetween,
  type NotificationItem,
  type NotificationSettings,
  notificationMessage,
  plantNotificationLabel,
  REBALANCING_REMINDER_DAYS,
  readNotificationSettings,
  rebalancingNotificationKey,
  type ServerNotificationKind,
} from "@seedbook/domain/notifications";
import {
  checkPlantGoal,
  type GoalCheckAccount,
  portfolioDrift,
  reachedStageCount,
} from "@seedbook/domain/plant-goal-check";
import {
  DRIFT_RECORD_KINDS,
  type DriftLineKind,
  driftLineId,
  driftSinceFromRecords,
  marketCloseTime,
  nextDriftLine,
} from "@seedbook/domain/v1/drift-since";
import type { PortfolioRecordDetail } from "@seedbook/domain/v1/value-record";
import { and, eq, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { Database } from "../client";
import * as schema from "../schema";
import { loadPrices } from "../value-records";
import type { PushSender } from "./apns";

/**
 * 하루 자산 알림 — 목표 도달·비중 이탈·리밸런싱 할 일 (`@seedbook/domain/notifications`). 서버 스케줄러의 장 마감
 * 작업이 평일 오후 시세 수집·계좌 평가 기록 뒤 부른다.
 *
 * - **알림과 푸시를 나눈다**: 모든 cloud 모드 사용자를 판단해 알림함에 남기고(`push_notification_log`), 그중
 *   받을 수 있는 기기가 있으면 푸시로도 보낸다. 알림 권한을 거절했거나 Android 라 기기가 없어도 알림함에는 있다.
 *   기기마다 등록한 종류만 보낸다 — 기기 로컬 예약을 하던 옛 앱은 `goal` 만 등록해 비중·리밸런싱은 푸시로 받지
 *   않는다 (알림함에는 있다). 종류별 켜기(`notification_setting`)는 알림함·푸시 모두에 적용한다.
 * - 판단은 앱과 같은 규칙이다 (`@seedbook/domain/plant-goal-check`). 식물·자산 필드는 읽기만 한다. 비중 이탈은
 *   포트폴리오 기록의 이탈 줄로 남긴다 (`@seedbook/domain/v1/drift-since` — 상태가 바뀔 때만 “기준 벗어남”·“기준
 *   안으로” 한 줄). 오늘 알림을 받은 사용자도, 조용한 시간에도 매일 남긴다. 알림의 “며칠째” 는 그 기록의 이탈일로
 *   세고, `drift_notification_state` 에는 이번 이탈에서 몇째 날에 알렸는지만 둔다.
 * - 같은 알림은 한 번 (`push_notification_log.key`), 사용자당 하루 1건 (여러 개면 푸시를 묶는다, 알림함에는
 *   하나씩), 조용한 시간(21~08시 KST)에는 판단하지 않는다 (다음 판단 날 남긴다). 기록을 먼저 남기고 보낸다 —
 *   실패해도 다시 보내지 않는다 (많이 보내는 것보다 낫다).
 * - 공지(`notice`)는 여기가 아니다 — 운영 명령이 낸다 (`apps/server/src/push/notices.ts`).
 */

export interface DailyNotificationsResult {
  /** 조용한 시간이라 건너뛰었다. */
  quiet: boolean;
  /** 판단한 사용자 수 (cloud 모드). */
  users: number;
  /** 알림함에 새 알림을 남긴 사용자 수. */
  notifiedUsers: number;
  /** 보낸 기기 수. */
  sent: number;
  /** 더는 유효하지 않아 지운 기기 수. */
  removedDevices: number;
}

interface Device {
  token: string;
  userId: string;
  appId: string;
  environment: string;
  kinds: string[];
}

/** 보낼 후보 하나 — 알림, 중복 방지 키, 받을 수 있는 기기 종류, 보내면 바꿀 이탈 상태. */
interface Pending {
  item: NotificationItem;
  key: string;
  kind: ServerNotificationKind;
  driftUpdate?: { portfolioId: string; driftSince: string; notifiedDays: number };
}

export async function sendDailyNotifications(
  db: Database,
  date: string,
  /** 푸시 발송기. null 이면(APNs 키 없음) 알림함에만 남기고 보내지 않는다. */
  sender: PushSender | null,
  now: Date = new Date()
): Promise<DailyNotificationsResult> {
  const result: DailyNotificationsResult = {
    quiet: false,
    users: 0,
    notifiedUsers: 0,
    sent: 0,
    removedDevices: 0,
  };
  const userIds = await selectCloudUsers(db);
  // 이탈 줄은 알림과 상관없이 남긴다 (조용한 시간에 다시 돌아도).
  const judgements = await judgePortfolios(db, userIds, date, now);
  if (isQuietHour(now)) return { ...result, quiet: true };
  result.users = userIds.length;
  if (userIds.length === 0) return result;
  const devices = await selectDevices(db);

  const log = schema.pushNotificationLog;
  const [settingsByUser, notifiedToday, sentKeys] = await Promise.all([
    loadSettings(db, userIds),
    db
      .select({ userId: log.userId })
      .from(log)
      .where(and(inArray(log.userId, userIds), eq(log.date, date)))
      .then((rows) => new Set(rows.map((r) => r.userId))),
    db
      .select({ key: log.key })
      .from(log)
      .where(and(inArray(log.userId, userIds), inArray(log.kind, ["goal", "rebalancing"])))
      .then((rows) => new Set(rows.map((r) => r.key))),
  ]);
  const settingsOf = (userId: string) =>
    settingsByUser.get(userId) ?? readNotificationSettings(null);

  const pending = new Map<string, Pending[]>();
  const add = (userId: string, entry: Pending) => {
    pending.set(userId, [...(pending.get(userId) ?? []), entry]);
  };

  for (const entry of judgements) {
    const { userId, portfolio } = entry;
    if (notifiedToday.has(userId)) continue;
    const settings = settingsOf(userId);
    const label = plantNotificationLabel(portfolio.name);

    const goal = entry.goal;
    if (settings.goal && goal !== null) {
      const key = goalNotificationKey(goal.goalId, goal.stage);
      if (!sentKeys.has(key)) {
        add(userId, {
          key,
          kind: "goal",
          item: {
            kind: "goal",
            portfolioId: portfolio.id,
            goal: { label, goalAmount: goal.amount, growthStage: goal.stage },
          },
        });
      }
    }

    const drift = entry.drift;
    if (drift === null || !driftNotificationsOn(settings, portfolio.id)) continue;
    const { since, notifiedDays, worst } = drift;
    const elapsed = kstDaysBetween(since, date);
    const due = dueDriftDays(settings, elapsed, notifiedDays);
    if (due === null) continue;
    add(userId, {
      key: driftNotificationKey(portfolio.id, since, due),
      kind: "drift",
      item: {
        kind: "drift",
        portfolioId: portfolio.id,
        drift: {
          label,
          days: elapsed,
          worstName: worst.name,
          worstDriftPercent: worst.driftPercent,
          worstActualPercent: worst.actualPercent,
          driftMode: portfolio.driftMode,
          thresholdPercent: portfolio.driftThresholdPercent,
        },
      },
      driftUpdate: { portfolioId: portfolio.id, driftSince: since, notifiedDays: due },
    });
  }

  const waitingUsers = userIds.filter((id) => !notifiedToday.has(id) && settingsOf(id).rebalancing);
  for (const session of await openRebalancings(db, waitingUsers)) {
    const days = kstDaysBetween(kstDateString(session.startedAt), date);
    const key = rebalancingNotificationKey(session.id);
    if (days < REBALANCING_REMINDER_DAYS || session.remaining <= 0 || sentKeys.has(key)) continue;
    add(session.userId, {
      key,
      kind: "rebalancing",
      item: {
        kind: "rebalancing",
        rebalancingId: session.id,
        rebalancing: {
          label: session.accountName || session.portfolioName,
          days,
          remaining: session.remaining,
        },
      },
    });
  }

  for (const [userId, candidates] of pending) {
    const userDevices = devices.filter((d) => d.userId === userId);
    const inserted = new Set(
      (
        await db
          .insert(log)
          .values(
            candidates.map((c) => ({
              userId,
              key: c.key,
              kind: c.kind,
              date,
              ...inboxEntry(c.item),
            }))
          )
          .onConflictDoNothing()
          .returning({ key: log.key })
      ).map((row) => row.key)
    );
    const sending = candidates.filter((c) => inserted.has(c.key));
    if (sending.length === 0) continue;

    for (const { driftUpdate } of sending) {
      if (!driftUpdate) continue;
      const s = schema.driftNotificationState;
      const values = {
        driftSince: driftUpdate.driftSince,
        notifiedDays: driftUpdate.notifiedDays,
        updatedAt: now,
      };
      await db
        .insert(s)
        .values({ userId, portfolioId: driftUpdate.portfolioId, ...values })
        .onConflictDoUpdate({ target: [s.userId, s.portfolioId], set: values });
    }

    result.notifiedUsers += 1;
    if (!sender) continue;
    for (const device of userDevices) {
      const message = notificationMessage(
        sending.filter((c) => device.kinds.includes(c.kind)).map((c) => c.item)
      );
      if (!message) continue;
      const data: Record<string, string> = { kind: message.data.kind };
      if (message.data.portfolioId) data.portfolioId = message.data.portfolioId;
      if (message.data.rebalancingId) data.rebalancingId = message.data.rebalancingId;
      const outcome = await sender.send(device, { title: message.title, body: message.body, data });
      if (outcome === "sent") result.sent += 1;
      if (outcome === "unregistered") {
        await db.delete(schema.pushDevice).where(eq(schema.pushDevice.token, device.token));
        result.removedDevices += 1;
      }
    }
  }
  return result;
}

/** cloud 모드 사용자 — 자산 알림을 판단할 사람. */
async function selectCloudUsers(db: Database): Promise<string[]> {
  const pref = schema.userPreference;
  const rows = await db
    .select({ userId: pref.userId })
    .from(pref)
    .where(eq(pref.storageMode, "cloud"));
  return rows.map((row) => row.userId);
}

/** cloud 모드 사용자의 푸시 기기 (공지만 등록한 기기는 자산 알림 종류가 없어 아무것도 받지 않는다). */
function selectDevices(db: Database): Promise<Device[]> {
  const d = schema.pushDevice;
  const pref = schema.userPreference;
  return db
    .select({
      token: d.token,
      userId: d.userId,
      appId: d.appId,
      environment: d.environment,
      kinds: d.kinds,
    })
    .from(d)
    .innerJoin(pref, and(eq(pref.userId, d.userId), eq(pref.storageMode, "cloud")))
    .where(sql`cardinality(${d.kinds}) > 0`);
}

async function loadSettings(
  db: Database,
  userIds: string[]
): Promise<Map<string, NotificationSettings>> {
  const n = schema.notificationSetting;
  const rows = await db
    .select({
      userId: n.userId,
      goal: n.goal,
      drift: n.drift,
      driftRepeat: n.driftRepeat,
      rebalancing: n.rebalancing,
      mutedPortfolioIds: n.mutedPortfolioIds,
    })
    .from(n)
    .where(inArray(n.userId, userIds));
  return new Map(
    rows.map(({ userId, ...settings }) => [userId, readNotificationSettings(settings)])
  );
}

interface PortfolioJudgement {
  userId: string;
  portfolio: {
    id: string;
    name: string;
    driftMode: "relative" | "absolute";
    driftThresholdPercent: number;
  };
  /**
   * 진행 중 목표에서 이번에 닿은 다음 단계 — 목표 id, 지금 단계(이룬 단계 수), 단계 금액(원). 닿지 않았으면
   * null.
   */
  goal: { goalId: string; stage: number; amount: number } | null;
  /**
   * 기준을 벗어나 있으면 이탈일(기록), 이번 이탈에서 마지막으로 알린 차례, 가장 많이 벗어난 행. 아니거나 판단할 수
   * 없으면 null.
   */
  drift: {
    since: string;
    notifiedDays: number | null;
    worst: { name: string | null; driftPercent: number; actualPercent: number };
  } | null;
}

/**
 * 사용자들의 포트폴리오를 그날 종가로 판단한다 — 목표 도달과 비중 이탈. 이탈 상태가 바뀌면 포트폴리오 기록에 이탈 줄을
 * 남긴다 (`nextDriftLine`, 시세가 다 온 판정에서만 — 종가라 회복도 바로 인정한다).
 */
async function judgePortfolios(
  db: Database,
  userIds: string[],
  date: string,
  now: Date
): Promise<PortfolioJudgement[]> {
  if (userIds.length === 0) return [];
  const p = schema.portfolio;
  const portfolios = await db
    .select({
      id: p.id,
      userId: p.userId,
      name: p.name,
      driftMode: p.driftMode,
      driftThresholdPercent: p.driftThresholdPercent,
    })
    .from(p)
    .where(and(inArray(p.userId, userIds), isNull(p.deletedAt)));
  const portfolioIds = portfolios.map((row) => row.id);
  if (portfolioIds.length === 0) return [];

  // 포트폴리오 주인의 계좌만 모은다.
  const a = schema.investmentAccount;
  const accounts = await db
    .select({ id: a.id, portfolioId: a.portfolioId })
    .from(a)
    .innerJoin(p, and(eq(p.id, a.portfolioId), eq(p.userId, a.userId)))
    .where(
      and(inArray(a.portfolioId, portfolioIds), isNull(a.deletedAt), isNotNull(a.portfolioId))
    );
  const accountIds = accounts.map((row) => row.id);

  const h = schema.stockHolding;
  const c = schema.cashItem;
  const al = schema.portfolioAllocation;
  const s = schema.driftNotificationState;
  const g = schema.portfolioGoal;
  const r = schema.portfolioValueRecord;
  const [holdings, cashItems, allocations, states, openGoals, driftLines] = await Promise.all([
    accountIds.length === 0
      ? []
      : db
          .select({
            accountId: h.accountId,
            market: h.market,
            ticker: h.ticker,
            quantity: h.quantity,
          })
          .from(h)
          .where(and(inArray(h.accountId, accountIds), isNull(h.deletedAt))),
    accountIds.length === 0
      ? []
      : db
          .select({ accountId: c.accountId, amount: c.amount })
          .from(c)
          .where(and(inArray(c.accountId, accountIds), isNull(c.deletedAt))),
    db
      .select({
        portfolioId: al.portfolioId,
        market: al.market,
        ticker: al.ticker,
        name: al.name,
        targetPercent: al.targetPercent,
      })
      .from(al)
      .where(and(inArray(al.portfolioId, portfolioIds), isNull(al.deletedAt))),
    db
      .select({
        portfolioId: s.portfolioId,
        driftSince: s.driftSince,
        notifiedDays: s.notifiedDays,
      })
      .from(s)
      .where(inArray(s.userId, userIds)),
    // 진행 중 목표 (포트폴리오마다 하나 — 수확하지 않은 것).
    db
      .select({ id: g.id, portfolioId: g.portfolioId, stages: g.stages })
      .from(g)
      .where(and(inArray(g.portfolioId, portfolioIds), isNull(g.endedAt), isNull(g.deletedAt))),
    // 이탈을 계산하는 줄 (이탈 줄·기준 변경).
    db
      .select({ id: r.id, portfolioId: r.portfolioId, occurredAt: r.occurredAt, detail: r.detail })
      .from(r)
      .where(
        and(
          inArray(r.userId, userIds),
          inArray(r.portfolioId, portfolioIds),
          inArray(sql<string>`${r.detail}->>'kind'`, [...DRIFT_RECORD_KINDS])
        )
      ),
  ]);
  const driftLinesOf = new Map<
    string,
    { id: string; occurredAt: string; detail: PortfolioRecordDetail }[]
  >();
  for (const line of driftLines) {
    const entry = { id: line.id, occurredAt: line.occurredAt.toISOString(), detail: line.detail };
    driftLinesOf.set(line.portfolioId, [...(driftLinesOf.get(line.portfolioId) ?? []), entry]);
  }
  // 오늘 판정이면 지금 시각, 지난 날을 다시 돌리면 그날 장 마감 시각 (줄의 날짜가 그날이 되게).
  const lineTime = kstDateString(now) === date ? now : new Date(marketCloseTime(date));
  const openGoalOf = new Map(openGoals.map((row) => [row.portfolioId, row]));

  const priceCache = new Map<string, SnapshotPrice | null>();
  await loadPrices(db, date, holdings, priceCache);
  const priceOf = (market: string, ticker: string) =>
    priceCache.get(snapshotPriceKey(market, ticker))?.close ?? null;
  const stateOf = new Map(states.map(({ portfolioId, ...state }) => [portfolioId, state]));

  const judgements: PortfolioJudgement[] = [];
  for (const portfolio of portfolios) {
    const linked: GoalCheckAccount[] = accounts
      .filter((acc) => acc.portfolioId === portfolio.id)
      .map((acc) => ({
        holdings: holdings.filter((row) => row.accountId === acc.id),
        cashAmounts: cashItems.filter((row) => row.accountId === acc.id).map((row) => row.amount),
      }));
    const targets = allocations.filter((row) => row.portfolioId === portfolio.id);
    const openGoal = openGoalOf.get(portfolio.id) ?? null;
    const check = checkPlantGoal(
      { stages: openGoal?.stages ?? [] },
      linked,
      targets,
      portfolio,
      priceOf
    );
    const drift = portfolioDrift(linked, targets, portfolio, priceOf);

    let since = driftSinceFromRecords(driftLinesOf.get(portfolio.id) ?? []);
    const kind = nextDriftLine(since, {
      state: drift.state,
      pricesComplete: check.pricesComplete,
      closing: true,
    });
    if (kind !== null) {
      await writeDriftLine(db, portfolio, kind, { date, at: lineTime, totalValue: check.value });
      since = kind === "drift_started" ? date : null;
    }
    const notified = stateOf.get(portfolio.id);

    const worst = drift.worst;
    judgements.push({
      userId: portfolio.userId,
      portfolio,
      goal:
        check.reached && openGoal !== null && check.goalAmount !== null
          ? {
              goalId: openGoal.id,
              stage: reachedStageCount({ stages: openGoal.stages }),
              amount: check.goalAmount,
            }
          : null,
      drift:
        check.pricesComplete && drift.state === "needs-rebalancing" && worst && since !== null
          ? {
              since,
              // 지난 이탈의 차례는 이번 이탈과 상관없다.
              notifiedDays: notified?.driftSince === since ? notified.notifiedDays : null,
              worst: {
                name:
                  worst.ticker === null
                    ? null
                    : targets.find((t) => t.market === worst.market && t.ticker === worst.ticker)
                        ?.name || worst.ticker,
                driftPercent: worst.driftPercent,
                actualPercent: worst.actualPercent,
              },
            }
          : null,
    });
  }
  return judgements;
}

/** 이탈 줄 하나 — id 가 (포트폴리오, 날짜, 종류)로 정해져 같은 날 다시 돌아도 한 줄이다. */
async function writeDriftLine(
  db: Database,
  portfolio: { id: string; userId: string; name: string },
  kind: DriftLineKind,
  at: { date: string; at: Date; totalValue: number }
): Promise<void> {
  await db
    .insert(schema.portfolioValueRecord)
    .values({
      id: driftLineId(portfolio.id, at.date, kind),
      userId: portfolio.userId,
      portfolioId: portfolio.id,
      occurredAt: at.at,
      totalValue: at.totalValue,
      detail: { kind, portfolioName: portfolio.name },
    })
    .onConflictDoNothing();
}

/**
 * 끝나지 않은 리밸런싱과 남은 매매 수. 남은 매매 = 사고팔 할 일(`hold` 제외) 중 체결로 끝나지 않은 것 — 할 일
 * 상태는 저장하지 않고 주문으로 계산한다 (열린 주문이 있거나 체결된 수량이 없으면 남은 것). 이름은 걸린 계좌의
 * 이름 (여럿이면 가나다 순 첫 계좌, 지금 앱은 하나만 만든다).
 */
async function openRebalancings(db: Database, userIds: string[]) {
  if (userIds.length === 0) return [];
  const r = schema.rebalancing;
  const ra = schema.rebalancingAccount;
  const t = schema.rebalancingTask;
  const o = schema.rebalancingOrder;
  const orderState = db
    .select({
      taskId: o.rebalancingTaskId,
      open: sql<boolean>`bool_or(${o.status} = 'open')`.as("open"),
      filled: sql<number>`sum(${o.filledQuantity})`.as("filled"),
    })
    .from(o)
    .where(isNull(o.deletedAt))
    .groupBy(o.rebalancingTaskId)
    .as("order_state");
  return db
    .select({
      id: r.id,
      userId: r.userId,
      accountName: sql<string | null>`min(${ra.accountName})`,
      portfolioName: r.portfolioName,
      startedAt: r.startedAt,
      remaining:
        sql<number>`count(distinct ${t.id}) filter (where coalesce(${orderState.open}, false) or coalesce(${orderState.filled}, 0) <= 0)`.mapWith(
          Number
        ),
    })
    .from(r)
    .leftJoin(ra, and(eq(ra.rebalancingId, r.id), isNull(ra.deletedAt)))
    .leftJoin(t, and(eq(t.rebalancingAccountId, ra.id), isNull(t.deletedAt), ne(t.action, "hold")))
    .leftJoin(orderState, eq(orderState.taskId, t.id))
    .where(and(inArray(r.userId, userIds), isNull(r.deletedAt), eq(r.status, "in_progress")))
    .groupBy(r.id);
}

/** 알림함에 남길 이 알림만의 문구와 열 화면 (묶어서 보내도 알림함에는 하나씩). */
function inboxEntry(item: NotificationItem) {
  const message = notificationMessage([item]);
  return {
    title: message?.title ?? null,
    body: message?.body ?? null,
    portfolioId: message?.data.portfolioId ?? null,
    rebalancingId: message?.data.rebalancingId ?? null,
  };
}
