import { randomUUID } from "node:crypto";
import { queryDriftSince, schema, sendDailyNotifications } from "@seedbook/database";
import { kstDateString } from "@seedbook/domain/kst";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
  type PushDeviceKind,
} from "@seedbook/domain/notifications";
import { openTestDb } from "@test/db/test-db";
import { and, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { writeNotificationSettings } from "./notification-settings";
import { registerPushDevice } from "./push-devices";
import { createTestSession, fakeSender, testToken } from "./push-test-fixtures";

const { db, createTestUser, close } = openTestDb();

// StockPrice 는 공용 표라 이 파일만 쓰는 시장 이름으로 넣고 끝에 지운다.
const MARKET = `TEST-${randomUUID().slice(0, 8)}`;
afterAll(async () => {
  await db.delete(schema.stockPrice).where(eq(schema.stockPrice.stockMarket, MARKET));
  await close();
});

const DAY = "2026-11-27";
/** 16:50 KST — 오후 수집 뒤. */
const AFTER_CLOSE = new Date("2026-11-27T07:50:00.000Z");
const TICKER = "000001";
const PRICE = 10_000;

await db.insert(schema.stockPrice).values({
  stockMarket: MARKET,
  stockTicker: TICKER,
  date: new Date(`${DAY}T00:00:00+09:00`),
  open: PRICE,
  high: PRICE,
  low: PRICE,
  close: PRICE,
  volume: 0,
});

interface Setup {
  storageMode?: "cloud" | "local";
  /** 기기가 등록한 종류. null 이면 기기가 없다 (알림 권한 거절·Android). */
  kinds?: PushDeviceKind[] | null;
  settings?: Partial<NotificationSettings>;
  /** 단계 목표가 하나뿐인 목표의 금액 (null 이면 목표 없음). */
  goalAmount?: number | null;
  /** 단계 목표들 (있으면 `goalAmount` 대신). */
  stageGoals?: number[];
  /** 이룬 단계 수. */
  growthStage?: number;
  /** 보유 수량 (× 10,000원). */
  quantity?: number;
  cash?: number;
  /** 목표 비중 (보유 종목 하나). */
  targetPercent?: number;
}

async function setup({
  storageMode = "cloud",
  kinds = ["goal", "drift", "rebalancing"],
  settings,
  goalAmount = 1_000_000,
  stageGoals = [],
  growthStage = 0,
  quantity = 100,
  cash = 0,
  targetPercent = 100,
}: Setup = {}) {
  const userId = await createTestUser();
  await db.insert(schema.userPreference).values({ userId, storageMode });
  if (settings) {
    await writeNotificationSettings(
      db,
      userId,
      { ...DEFAULT_NOTIFICATION_SETTINGS, ...settings },
      AFTER_CLOSE
    );
  }
  const token = testToken();
  if (kinds !== null) {
    await registerPushDevice(
      db,
      { userId, sessionId: await createTestSession(db, userId) },
      { token, platform: "ios", appId: "ing.boogie.seedbook", environment: "production", kinds },
      AFTER_CLOSE
    );
  }

  const portfolioId = randomUUID();
  await db.insert(schema.portfolio).values({
    id: portfolioId,
    userId,
    name: "연금",
    color: "#111",
    driftMode: "absolute",
    driftThresholdPercent: 5,
    changeSeq: 1,
    sortKey: "a0",
  });
  // 진행 중 목표 — 단계 목표(없으면 지금 목표 하나), 앞에서부터 `growthStage` 개를 이뤘다.
  const amounts = stageGoals.length > 0 ? stageGoals : goalAmount !== null ? [goalAmount] : [];
  const goalId = randomUUID();
  if (amounts.length > 0) {
    await db.insert(schema.portfolioGoal).values({
      id: goalId,
      portfolioId,
      userId,
      seq: 1,
      stages: amounts.map((amount, i) => ({
        amount,
        reachedAt: i < growthStage ? "2026-01-01T00:00:00.000Z" : null,
      })),
      startedAt: new Date("2026-01-01T00:00:00.000Z"),
      changeSeq: 1,
    });
  }
  await db.insert(schema.portfolioAllocation).values({
    id: randomUUID(),
    portfolioId,
    userId,
    market: MARKET,
    ticker: TICKER,
    name: TICKER,
    targetPercent,
    changeSeq: 1,
  });
  const accountId = randomUUID();
  await db.insert(schema.investmentAccount).values({
    id: accountId,
    userId,
    accountName: "계좌",
    accountKind: "general",
    color: "#000",
    portfolioId,
    changeSeq: 1,
  });
  await db.insert(schema.stockHolding).values({
    id: randomUUID(),
    accountId,
    userId,
    market: MARKET,
    ticker: TICKER,
    name: TICKER,
    quantity,
    changeSeq: 1,
  });
  const cashId = randomUUID();
  await db.insert(schema.cashItem).values({
    id: cashId,
    accountId,
    userId,
    label: "예수금",
    amount: cash,
    changeSeq: 1,
  });
  return { userId, token, portfolioId, goalId, cashId, accountId };
}

async function goalRow(id: string) {
  const [row] = await db.select().from(schema.portfolioGoal).where(eq(schema.portfolioGoal.id, id));
  return row!;
}

describe("sendDailyNotifications: goal reached", () => {
  it("notifies a cloud user whose plant reached the next goal, without growing it", async () => {
    const { token, portfolioId, goalId } = await setup({ goalAmount: 1_000_000, quantity: 100 });
    const before = await goalRow(goalId);
    const { sender, sent } = fakeSender();

    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);

    expect(sent.filter((s) => s.target.token === token)).toEqual([
      {
        target: expect.objectContaining({ token, appId: "ing.boogie.seedbook" }),
        message: {
          title: "연금",
          body: "평가금액이 목표 100만원에 닿았어요. 정원에서 확인해 보세요.",
          data: { kind: "goal", portfolioId },
        },
      },
    ]);
    expect(await goalRow(goalId)).toEqual(before);
  });

  it("uses the stage goal when the current goal is empty", async () => {
    const { token } = await setup({
      goalAmount: null,
      stageGoals: [100_000, 900_000, 2_000_000, 3_000_000, 4_000_000],
      growthStage: 1,
    });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sent.find((s) => s.target.token === token)?.message.body).toContain("90만원");
  });

  it("does not notify below the goal", async () => {
    const { token } = await setup({ goalAmount: 1_000_001 });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sent.some((s) => s.target.token === token)).toBe(false);
  });

  it("counts only the portfolio owner's accounts", async () => {
    // 주인 계좌는 목표에 1원 모자란다. 다른 사용자 계좌가 같은 포트폴리오를 가리켜도 더하지 않는다.
    const { token, portfolioId } = await setup({ goalAmount: 1_000_001, quantity: 100 });
    const other = await setup({ kinds: null, goalAmount: null });
    await db
      .update(schema.investmentAccount)
      .set({ portfolioId })
      .where(eq(schema.investmentAccount.id, other.accountId));
    const { sender, sent } = fakeSender();

    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);

    expect(sent.some((s) => s.target.token === token)).toBe(false);
  });

  it("does not notify while the allocation is off its target (the app would not grow it)", async () => {
    // 종목 100% 목표인데 예수금이 절반 — 이격 초과.
    // (비중 이탈은 벗어난 날 바로 알리므로 그 알림만 간다.)
    const { token } = await setup({ goalAmount: 1_000_000, cash: 1_000_000 });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sentTo(sent, token).map((m) => m.data?.kind)).toEqual(["drift"]);
  });

  it("does not notify local-mode users, devices without the kind or users who turned it off", async () => {
    const local = await setup({ storageMode: "local" });
    const off = await setup({ kinds: [] });
    const noGoal = await setup({ kinds: ["drift"] });
    const accountOff = await setup({ settings: { goal: false } });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    const tokens = [local.token, off.token, noGoal.token, accountOff.token];
    expect(sent.some((s) => tokens.includes(s.target.token))).toBe(false);
  });

  it("notifies the same stage only once", async () => {
    const { token } = await setup();
    const first = fakeSender();
    await sendDailyNotifications(db, DAY, first.sender, AFTER_CLOSE);
    const next = fakeSender();
    await sendDailyNotifications(db, "2026-11-28", next.sender, AFTER_CLOSE);
    expect(first.sent.filter((s) => s.target.token === token)).toHaveLength(1);
    expect(next.sent.some((s) => s.target.token === token)).toBe(false);
  });

  it("sends nothing in quiet hours (21~08 KST)", async () => {
    const { token } = await setup();
    const { sender, sent } = fakeSender();
    const result = await sendDailyNotifications(db, DAY, sender, new Date("2026-11-27T13:00:00Z"));
    expect(result.quiet).toBe(true);
    expect(sent.some((s) => s.target.token === token)).toBe(false);
  });

  it("removes devices APNs reports as unregistered", async () => {
    const { token } = await setup();
    const { sender } = fakeSender([token]);
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    const rows = await db
      .select()
      .from(schema.pushDevice)
      .where(eq(schema.pushDevice.token, token));
    expect(rows).toEqual([]);
  });
});

// 종목 100% 목표에 보유 100만원 + 예수금 20만원 → 예수금 16.7% (기준 ±5%p 의 2배도 넘는다).
const DRIFTING = { goalAmount: null, cash: 200_000 } satisfies Setup;

async function driftState(userId: string, portfolioId: string) {
  const s = schema.driftNotificationState;
  const [row] = await db
    .select()
    .from(s)
    .where(and(eq(s.userId, userId), eq(s.portfolioId, portfolioId)));
  return row ?? null;
}

/** 이 포트폴리오의 이탈 줄 — [종류, KST 날짜]. */
async function driftLines(userId: string, portfolioId: string) {
  const r = schema.portfolioValueRecord;
  const rows = await db
    .select({ occurredAt: r.occurredAt, detail: r.detail })
    .from(r)
    .where(and(eq(r.userId, userId), eq(r.portfolioId, portfolioId)))
    .orderBy(r.occurredAt);
  return rows
    .filter((row) => row.detail.kind === "drift_started" || row.detail.kind === "drift_ended")
    .map((row) => [row.detail.kind, kstDateString(row.occurredAt)]);
}

const sentTo = (sent: ReturnType<typeof fakeSender>["sent"], token: string) =>
  sent.filter((s) => s.target.token === token).map((s) => s.message);

describe("sendDailyNotifications: allocation drift", () => {
  it("notifies on the first day of a drift", async () => {
    const { userId, token, portfolioId } = await setup(DRIFTING);
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);

    expect(sentTo(sent, token)).toEqual([
      {
        title: "연금",
        body: "포트폴리오가 기준을 벗어났어요. 가장 많이 벗어난 것: 예수금 비중 16.7% (목표 0%)",
        data: { kind: "drift", portfolioId },
      },
    ]);
    expect(await driftLines(userId, portfolioId)).toEqual([["drift_started", DAY]]);
    expect(await driftState(userId, portfolioId)).toMatchObject({
      driftSince: DAY,
      notifiedDays: 0,
    });
  });

  it("writes one start line for a drift, however many days or runs it lasts", async () => {
    const { userId, portfolioId } = await setup(DRIFTING);
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);
    await sendDailyNotifications(db, "2026-11-30", fakeSender().sender, AFTER_CLOSE);

    expect(await driftLines(userId, portfolioId)).toEqual([["drift_started", DAY]]);
    expect(await queryDriftSince(db, userId)).toEqual([{ portfolioId, driftSince: DAY }]);
  });

  it("records the drift in quiet hours too, without sending", async () => {
    const { userId, token, portfolioId } = await setup(DRIFTING);
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, new Date("2026-11-27T13:00:00Z"));

    expect(sentTo(sent, token)).toEqual([]);
    expect(await driftLines(userId, portfolioId)).toEqual([["drift_started", DAY]]);
  });

  it("does not record drift for local users", async () => {
    const { userId, portfolioId } = await setup({ ...DRIFTING, storageMode: "local" });
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);

    expect(await driftLines(userId, portfolioId)).toEqual([]);
  });

  it("ignores the old 'n-th day' and 'big drift' choices: one alert on the first day", async () => {
    // 옛 앱이 보내는 값 — 설정 모양에는 없고, 저장해도 쓰지 않는다.
    const legacy = { driftDays: 7, driftBig: true } as Partial<NotificationSettings>;
    const { token } = await setup({ ...DRIFTING, settings: legacy });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);

    expect(sentTo(sent, token).map((m) => m.body)).toEqual([
      "포트폴리오가 기준을 벗어났어요. 가장 많이 벗어난 것: 예수금 비중 16.7% (목표 0%)",
    ]);
  });

  it("notifies once per drift by default", async () => {
    const { token } = await setup(DRIFTING);
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);
    const later = fakeSender();
    await sendDailyNotifications(db, "2026-12-04", later.sender, AFTER_CLOSE);

    expect(sentTo(later.sent, token)).toEqual([]);
  });

  it("repeats every 3 days when chosen", async () => {
    const { token } = await setup({ ...DRIFTING, settings: { driftRepeat: "every3days" } });
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);
    const nextDay = fakeSender();
    await sendDailyNotifications(db, "2026-11-28", nextDay.sender, AFTER_CLOSE);
    const third = fakeSender();
    await sendDailyNotifications(db, "2026-11-30", third.sender, AFTER_CLOSE);

    expect(sentTo(nextDay.sent, token)).toEqual([]);
    expect(sentTo(third.sent, token).map((m) => m.body)).toEqual([
      expect.stringContaining("3일째"),
    ]);
  });

  it("ends the drift on the close once back in range, and starts over", async () => {
    const { userId, portfolioId, cashId } = await setup(DRIFTING);
    await sendDailyNotifications(db, DAY, fakeSender().sender, AFTER_CLOSE);
    await db.update(schema.cashItem).set({ amount: 0 }).where(eq(schema.cashItem.id, cashId));
    await sendDailyNotifications(db, "2026-11-30", fakeSender().sender, AFTER_CLOSE);

    expect(await driftLines(userId, portfolioId)).toEqual([
      ["drift_started", DAY],
      ["drift_ended", "2026-11-30"],
    ]);
    expect(await queryDriftSince(db, userId)).toEqual([]);

    // 다시 벗어나면 새 이탈 — 알림 차례도 처음부터.
    await db.update(schema.cashItem).set({ amount: 200_000 }).where(eq(schema.cashItem.id, cashId));
    const again = fakeSender();
    await sendDailyNotifications(db, "2026-12-01", again.sender, AFTER_CLOSE);
    expect(await queryDriftSince(db, userId)).toEqual([{ portfolioId, driftSince: "2026-12-01" }]);
    expect(await driftState(userId, portfolioId)).toMatchObject({
      driftSince: "2026-12-01",
      notifiedDays: 0,
    });
  });

  it("skips muted portfolios, turned-off drift and old app devices", async () => {
    const muted = await setup(DRIFTING);
    await writeNotificationSettings(
      db,
      muted.userId,
      { ...DEFAULT_NOTIFICATION_SETTINGS, mutedPortfolioIds: [muted.portfolioId] },
      AFTER_CLOSE
    );
    const off = await setup({ ...DRIFTING, settings: { drift: false } });
    const oldApp = await setup({ ...DRIFTING, kinds: ["goal"] });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    const tokens = [muted.token, off.token, oldApp.token];
    expect(sent.some((s) => tokens.includes(s.target.token))).toBe(false);
  });
});

/**
 * 할 일 상태 — 저장하지 않고 주문으로 정해진다: 체결된 주문(`filled`), 주문 없음(`pending`), 일부 체결된 열린
 * 주문(`ordered`), 일부 체결 뒤 잔량 취소(`cancelled`, 체결로 끝남), 사고팔 것이 없는 종목(`hold`).
 */
type TaskState = "filled" | "pending" | "ordered" | "cancelled" | "hold";

async function addRebalancing(
  userId: string,
  {
    startedAt,
    endedAt = null,
    tasks,
  }: { startedAt: Date; endedAt?: Date | null; tasks: TaskState[] }
) {
  const id = randomUUID();
  await db.insert(schema.rebalancing).values({
    id,
    userId,
    portfolioId: randomUUID(),
    portfolioName: "연금",
    status: endedAt ? "completed" : "in_progress",
    startedAt,
    endedAt,
    updatedAt: startedAt,
    changeSeq: 1,
  });
  const accountRowId = randomUUID();
  await db.insert(schema.rebalancingAccount).values({
    id: accountRowId,
    rebalancingId: id,
    userId,
    accountId: randomUUID(),
    accountName: "ISA",
    startCash: 0,
    tradableAmount: 0,
    changeSeq: 1,
  });
  for (const state of tasks) {
    const taskId = randomUUID();
    await db.insert(schema.rebalancingTask).values({
      id: taskId,
      userId,
      rebalancingAccountId: accountRowId,
      allocationId: randomUUID(),
      market: MARKET,
      ticker: TICKER,
      name: TICKER,
      targetPercent: 50,
      startQuantity: 0,
      action: state === "hold" ? "hold" : "buy",
      amount: state === "hold" ? 0 : 1,
      changeSeq: 1,
    });
    if (state === "pending" || state === "hold") continue;
    await db.insert(schema.rebalancingOrder).values({
      id: randomUUID(),
      userId,
      rebalancingTaskId: taskId,
      quantity: 2,
      price: 1,
      filledQuantity: state === "filled" ? 2 : 1,
      filledAmount: state === "filled" ? 2 : 1,
      status: state === "ordered" ? "open" : state,
      orderedAt: startedAt,
      changeSeq: 1,
    });
  }
  return id;
}

describe("sendDailyNotifications: rebalancing tasks left", () => {
  // 2026-11-24 10:00 KST — 3일 전.
  const THREE_DAYS_AGO = new Date("2026-11-24T01:00:00.000Z");

  it("notifies remaining tasks three days after starting, once", async () => {
    const { userId, token } = await setup({ goalAmount: null });
    const id = await addRebalancing(userId, {
      startedAt: THREE_DAYS_AGO,
      tasks: ["filled", "pending"],
    });
    const first = fakeSender();
    await sendDailyNotifications(db, DAY, first.sender, AFTER_CLOSE);
    const next = fakeSender();
    await sendDailyNotifications(db, "2026-11-30", next.sender, AFTER_CLOSE);

    expect(sentTo(first.sent, token)).toEqual([
      {
        title: "ISA",
        body: "리밸런싱을 시작한 지 3일이 지났고 할 일이 1개 남았어요.",
        data: { kind: "rebalancing", rebalancingId: id },
      },
    ]);
    expect(sentTo(next.sent, token)).toEqual([]);
  });

  it("counts an open order as left and leaves holds and cancelled partial fills out", async () => {
    const { userId, token } = await setup({ goalAmount: null });
    await addRebalancing(userId, {
      startedAt: THREE_DAYS_AGO,
      tasks: ["ordered", "cancelled", "hold", "pending"],
    });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sentTo(sent, token).map((m) => m.body)).toEqual([
      "리밸런싱을 시작한 지 3일이 지났고 할 일이 2개 남았어요.",
    ]);
  });

  it("does not notify finished, too recent or fully done rebalancing", async () => {
    const { userId, token } = await setup({ goalAmount: null });
    await addRebalancing(userId, {
      startedAt: THREE_DAYS_AGO,
      endedAt: AFTER_CLOSE,
      tasks: ["pending"],
    });
    await addRebalancing(userId, {
      startedAt: new Date("2026-11-25T01:00:00Z"),
      tasks: ["pending"],
    });
    await addRebalancing(userId, { startedAt: THREE_DAYS_AGO, tasks: ["filled"] });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sentTo(sent, token)).toEqual([]);
  });
});

describe("sendDailyNotifications: one a day", () => {
  it("merges everything due today into one notification", async () => {
    const { userId, token } = await setup({ goalAmount: 1_000_000 });
    await addRebalancing(userId, {
      startedAt: new Date("2026-11-24T01:00:00Z"),
      tasks: ["pending"],
    });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sentTo(sent, token)).toEqual([
      {
        title: "확인할 것이 2개 있어요",
        body: "연금 목표 도달 · ISA 할 일 1개",
        data: { kind: "summary" },
      },
    ]);
  });

  it("gives an old app device only the kinds it registered", async () => {
    const { userId, token } = await setup({ goalAmount: 1_000_000, kinds: ["goal"] });
    await addRebalancing(userId, {
      startedAt: new Date("2026-11-24T01:00:00Z"),
      tasks: ["pending"],
    });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(sentTo(sent, token).map((m) => m.data)).toEqual([
      { kind: "goal", portfolioId: expect.any(String) },
    ]);
  });
});

describe("sendDailyNotifications: inbox", () => {
  async function logRows(userId: string) {
    const l = schema.pushNotificationLog;
    return db
      .select({
        kind: l.kind,
        title: l.title,
        body: l.body,
        portfolioId: l.portfolioId,
        rebalancingId: l.rebalancingId,
        readAt: l.readAt,
      })
      .from(l)
      .where(eq(l.userId, userId))
      .orderBy(l.kind);
  }

  it("keeps each alert's own text and screen even when the push merged them", async () => {
    const { userId, portfolioId } = await setup({ goalAmount: 1_000_000 });
    const rebalancingId = await addRebalancing(userId, {
      startedAt: new Date("2026-11-24T01:00:00Z"),
      tasks: ["pending"],
    });
    const { sender } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);

    expect(await logRows(userId)).toEqual([
      {
        kind: "goal",
        title: "연금",
        body: "평가금액이 목표 100만원에 닿았어요. 정원에서 확인해 보세요.",
        portfolioId,
        rebalancingId: null,
        readAt: null,
      },
      {
        kind: "rebalancing",
        title: "ISA",
        body: "리밸런싱을 시작한 지 3일이 지났고 할 일이 1개 남았어요.",
        portfolioId: null,
        rebalancingId,
        readAt: null,
      },
    ]);
  });
});

describe("sendDailyNotifications: inbox without push", () => {
  async function logKinds(userId: string) {
    const l = schema.pushNotificationLog;
    const rows = await db.select({ kind: l.kind }).from(l).where(eq(l.userId, userId));
    return rows.map((row) => row.kind).sort();
  }

  it("keeps the alert in the inbox of a cloud user with no device (notifications declined)", async () => {
    const { userId } = await setup({ goalAmount: 1_000_000, kinds: null });
    const { sender, sent } = fakeSender();
    const result = await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(await logKinds(userId)).toEqual(["goal"]);
    expect(sent).toEqual([]);
    expect(result.notifiedUsers).toBeGreaterThanOrEqual(1);
  });

  it("keeps the alert for a device that registered only notices, without pushing it", async () => {
    const { userId, token } = await setup({ goalAmount: 1_000_000, kinds: ["notice"] });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(await logKinds(userId)).toEqual(["goal"]);
    expect(sentTo(sent, token)).toEqual([]);
  });

  it("keeps kinds an old app device cannot receive in the inbox", async () => {
    const { userId, token } = await setup({ ...DRIFTING, kinds: ["goal"] });
    const { sender, sent } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(await logKinds(userId)).toEqual(["drift"]);
    expect(sentTo(sent, token)).toEqual([]);
  });

  it("keeps nothing for local-mode users or kinds turned off", async () => {
    const local = await setup({ storageMode: "local", kinds: null });
    const off = await setup({ kinds: null, settings: { goal: false } });
    const { sender } = fakeSender();
    await sendDailyNotifications(db, DAY, sender, AFTER_CLOSE);
    expect(await logKinds(local.userId)).toEqual([]);
    expect(await logKinds(off.userId)).toEqual([]);
  });

  it("keeps the inbox without APNs keys, sending nothing", async () => {
    const { userId } = await setup({ goalAmount: 1_000_000 });
    const result = await sendDailyNotifications(db, DAY, null, AFTER_CLOSE);
    expect(await logKinds(userId)).toEqual(["goal"]);
    expect(result.sent).toBe(0);
  });
});
