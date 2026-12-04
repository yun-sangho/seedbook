import { describe, expect, it } from "vitest";
import {
  compareInboxNewestFirst,
  DEFAULT_NOTIFICATION_SETTINGS,
  DRIFT_REPEATS,
  type DriftNotice,
  driftRepeatLabel,
  dueDriftDays,
  goalReachedMessage,
  inboxCursor,
  isPushDeviceKind,
  isQuietHour,
  isServerNotificationKind,
  kstDaysBetween,
  type NotificationItem,
  noticeIdOfInboxKey,
  noticeInboxKey,
  notificationMessage,
  parseInboxCursor,
  parseInboxKeys,
  parseNotificationSettings,
  plantNotificationLabel,
  pushDeviceKinds,
  readNotificationInbox,
  readNotificationSettings,
  trackDrift,
  wonLabel,
} from "./notifications";

describe("isQuietHour", () => {
  it("is quiet from 21:00 KST", () => {
    expect(isQuietHour(new Date("2026-11-27T12:00:00Z"))).toBe(true); // 21:00 KST
  });
  it("is quiet until 08:00 KST", () => {
    expect(isQuietHour(new Date("2026-11-27T22:59:00Z"))).toBe(true); // 07:59 KST
  });
  it("is not quiet at 08:00 and 20:59 KST", () => {
    expect(isQuietHour(new Date("2026-11-27T23:00:00Z"))).toBe(false);
    expect(isQuietHour(new Date("2026-11-27T11:59:00Z"))).toBe(false);
  });
});

describe("kstDaysBetween", () => {
  it("counts calendar days between KST dates", () => {
    expect(kstDaysBetween("2026-11-27", "2026-12-04")).toBe(7);
    expect(kstDaysBetween("2026-11-27", "2026-11-27")).toBe(0);
  });
});

const PORTFOLIO_ID = "0b6f3c1e-2d4a-4f5b-8c7d-9e0f1a2b3c4d";

describe("readNotificationSettings", () => {
  it("falls back to defaults for missing or broken values", () => {
    expect(readNotificationSettings(null)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    expect(
      readNotificationSettings({
        driftDays: 5,
        driftRepeat: "monthly",
        goal: "yes",
        reminderHour: 9,
      })
    ).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });
  it("keeps valid choices and drops the old settings (n-th day, big drift, reminder hour)", () => {
    expect(
      readNotificationSettings({ drift: false, driftDays: 14, driftBig: true, reminderHour: 9 })
    ).toEqual({ ...DEFAULT_NOTIFICATION_SETTINGS, drift: false });
  });
  it("drops broken and repeated portfolio ids", () => {
    expect(
      readNotificationSettings({ mutedPortfolioIds: [PORTFOLIO_ID, PORTFOLIO_ID, 3, ""] })
        .mutedPortfolioIds
    ).toEqual([PORTFOLIO_ID]);
  });
  it("drops ids that are not portfolio uuids (the server keeps them in a uuid column)", () => {
    expect(
      readNotificationSettings({ mutedPortfolioIds: ["p1", PORTFOLIO_ID] }).mutedPortfolioIds
    ).toEqual([PORTFOLIO_ID]);
  });
});

describe("parseNotificationSettings", () => {
  it("accepts a complete valid body", () => {
    const body = { ...DEFAULT_NOTIFICATION_SETTINGS, mutedPortfolioIds: [PORTFOLIO_ID] };
    expect(parseNotificationSettings(body)).toEqual(body);
  });
  it("accepts a body with a non-uuid portfolio id but leaves that id out", () => {
    expect(
      parseNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, mutedPortfolioIds: ["p1"] })
    ).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });
  it("ignores the old fields an old app may still send", () => {
    expect(
      parseNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, driftDays: 7, driftBig: true })
    ).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });
  it("rejects missing or invalid fields", () => {
    expect(parseNotificationSettings({ goal: true })).toBeNull();
    expect(
      parseNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, driftRepeat: "monthly" })
    ).toBeNull();
    expect(
      parseNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, mutedPortfolioIds: [1] })
    ).toBeNull();
  });
});

describe("dueDriftDays", () => {
  const once = { driftRepeat: "once" as const };

  it("sends on the first day of a drift", () => {
    expect(dueDriftDays(once, 0, null)).toBe(0);
  });
  it("sends a missed day (weekend) on the next check", () => {
    expect(dueDriftDays(once, 2, null)).toBe(0);
  });
  it("sends once per drift when repeat is once", () => {
    expect(dueDriftDays(once, 30, 0)).toBeNull();
  });
  it("repeats every day, every 3 days or every 7 days while still off", () => {
    expect(dueDriftDays({ driftRepeat: "daily" }, 1, 0)).toBe(1);
    expect(dueDriftDays({ driftRepeat: "daily" }, 1, 1)).toBeNull();
    expect(dueDriftDays({ driftRepeat: "every3days" }, 2, 0)).toBeNull();
    expect(dueDriftDays({ driftRepeat: "every3days" }, 3, 0)).toBe(3);
    expect(dueDriftDays({ driftRepeat: "weekly" }, 6, 0)).toBeNull();
    expect(dueDriftDays({ driftRepeat: "weekly" }, 9, 0)).toBe(7);
    expect(dueDriftDays({ driftRepeat: "weekly" }, 16, 14)).toBeNull();
  });
});

describe("drift repeat settings", () => {
  it("reads the new repeat choices and keeps unknown ones at the default", () => {
    expect(readNotificationSettings({ driftRepeat: "every3days" }).driftRepeat).toBe("every3days");
    expect(readNotificationSettings({ driftRepeat: "hourly" }).driftRepeat).toBe("once");
  });
  it("labels each choice", () => {
    expect(DRIFT_REPEATS.map((r) => driftRepeatLabel(r))).toEqual([
      "반복 안 함",
      "매일",
      "3일마다",
      "7일마다",
    ]);
  });
});

const drift = (changes: Partial<DriftNotice> = {}): DriftNotice => ({
  label: "몽글이",
  days: 7,
  worstName: "삼성전자",
  worstDriftPercent: 6.24,
  worstActualPercent: 36.24,
  driftMode: "absolute",
  thresholdPercent: 5,
  ...changes,
});

describe("notificationMessage", () => {
  it("reports the drift day and the most drifted stock", () => {
    expect(notificationMessage([{ kind: "drift", portfolioId: "p1", drift: drift() }])).toEqual({
      title: "몽글이",
      body: "포트폴리오가 기준을 벗어난 지 7일째예요. 가장 많이 벗어난 종목: 삼성전자 목표보다 6.2%p 많아요 (기준 ±5%p)",
      data: { kind: "drift", portfolioId: "p1" },
    });
  });
  it("uses the relative rule wording", () => {
    const item: NotificationItem = {
      kind: "drift",
      portfolioId: "p1",
      drift: drift({ driftMode: "relative", worstDriftPercent: -24, thresholdPercent: 15 }),
    };
    expect(notificationMessage([item])?.body).toBe(
      "포트폴리오가 기준을 벗어난 지 7일째예요. 가장 많이 벗어난 종목: 삼성전자 목표보다 24% 적어요 (기준 ±15%)"
    );
  });
  it("names cash when cash drifted most", () => {
    const item: NotificationItem = {
      kind: "drift",
      portfolioId: "p1",
      drift: drift({ days: 0, worstName: null, worstActualPercent: 8.1, worstDriftPercent: 8.1 }),
    };
    expect(notificationMessage([item])?.body).toBe(
      "포트폴리오가 기준을 벗어났어요. 가장 많이 벗어난 것: 예수금 비중 8.1% (목표 0%)"
    );
  });
  it("reports remaining rebalancing tasks", () => {
    expect(
      notificationMessage([
        {
          kind: "rebalancing",
          rebalancingId: "r1",
          rebalancing: { label: "ISA", days: 3, remaining: 2 },
        },
      ])
    ).toEqual({
      title: "ISA",
      body: "리밸런싱을 시작한 지 3일이 지났고 할 일이 2개 남았어요.",
      data: { kind: "rebalancing", rebalancingId: "r1" },
    });
  });
  it("merges different kinds into one in a fixed order", () => {
    expect(
      notificationMessage([
        {
          kind: "rebalancing",
          rebalancingId: "r1",
          rebalancing: { label: "ISA", days: 3, remaining: 2 },
        },
        { kind: "drift", portfolioId: "p2", drift: drift({ label: "노후" }) },
        {
          kind: "goal",
          portfolioId: "p1",
          goal: { label: "단풍이", goalAmount: 1, growthStage: 1 },
        },
      ])
    ).toEqual({
      title: "확인할 것이 3개 있어요",
      body: "단풍이 목표 도달 · 노후 기준 벗어남 7일째 · ISA 할 일 2개",
      data: { kind: "summary" },
    });
  });
  it("keeps the goal wording for goals only", () => {
    expect(
      notificationMessage([
        {
          kind: "goal",
          portfolioId: "p1",
          goal: { label: "몽글이", goalAmount: 12_000_000, growthStage: 1 },
        },
      ])
    ).toEqual({
      title: "몽글이",
      body: "평가금액이 목표 1,200만원에 닿았어요. 정원에서 확인해 보세요.",
      data: { kind: "goal", portfolioId: "p1" },
    });
  });
  it("leaves out the day count in the summary on the first drift day", () => {
    expect(
      notificationMessage([
        { kind: "drift", portfolioId: "p2", drift: drift({ label: "노후", days: 0 }) },
        {
          kind: "rebalancing",
          rebalancingId: "r1",
          rebalancing: { label: "ISA", days: 3, remaining: 1 },
        },
      ])?.body
    ).toBe("노후 기준 벗어남 · ISA 할 일 1개");
  });
  it("is null with nothing to send", () => {
    expect(notificationMessage([])).toBeNull();
  });
});

describe("plantNotificationLabel", () => {
  it("is the portfolio name, or a placeholder without one", () => {
    expect(plantNotificationLabel(" 노후 ")).toBe("노후");
    expect(plantNotificationLabel(" ")).toBe("이름 없는 포트폴리오");
  });
});

describe("wonLabel", () => {
  it("formats like numberToKorean", () => {
    expect(wonLabel(12_000_000)).toBe("1,200만원");
    expect(wonLabel(150_000_000)).toBe("1억5,000만원");
    expect(wonLabel(9_999)).toBe("0원");
  });
});

describe("goalReachedMessage", () => {
  it("names the plant and the goal", () => {
    expect(
      goalReachedMessage([{ label: "몽글이", goalAmount: 12_000_000, growthStage: 1 }])
    ).toEqual({
      title: "몽글이",
      body: "평가금액이 목표 1,200만원에 닿았어요. 정원에서 확인해 보세요.",
    });
  });
  it("calls the flower-stage goal the last goal", () => {
    expect(
      goalReachedMessage([{ label: "몽글이", goalAmount: 30_000_000, growthStage: 4 }])?.body
    ).toBe("평가금액이 마지막 목표 3,000만원에 닿았어요. 정원에서 확인해 보세요.");
  });
  it("merges several plants into one notification", () => {
    expect(
      goalReachedMessage([
        { label: "몽글이", goalAmount: 1, growthStage: 0 },
        { label: "연금", goalAmount: 1, growthStage: 2 },
      ])
    ).toEqual({
      title: "목표에 닿은 식물이 2개 있어요",
      body: "몽글이, 연금 · 정원에서 확인해 보세요.",
    });
  });
  it("is null with nothing reached", () => {
    expect(goalReachedMessage([])).toBeNull();
  });
});

describe("trackDrift", () => {
  const ok = { driftSince: null, lastOkOn: "2026-11-20", notifiedDays: null };

  it("starts a drift on the day the server sees it", () => {
    expect(trackDrift(ok, true, "2026-11-27")).toEqual({ ...ok, driftSince: "2026-11-27" });
    expect(trackDrift(null, true, "2026-11-27")?.driftSince).toBe("2026-11-27");
  });
  it("keeps an ongoing drift as is", () => {
    const drifting = { ...ok, driftSince: "2026-11-21", notifiedDays: 3 };
    expect(trackDrift(drifting, true, "2026-11-27")).toBe(drifting);
  });
  it("ends the drift as soon as it is back in range", () => {
    const drifting = { ...ok, driftSince: "2026-11-21", notifiedDays: 3 };
    expect(trackDrift(drifting, false, "2026-11-27")).toEqual({
      driftSince: null,
      lastOkOn: "2026-11-27",
      notifiedDays: null,
    });
  });
});

describe("readNotificationInbox", () => {
  const item = {
    key: "goal:p1:1:0",
    kind: "goal",
    title: "몽글이",
    body: "평가금액이 목표 100만원에 닿았어요.",
    portfolioId: "p1",
    rebalancingId: null,
    createdAt: "2026-11-27T07:50:00.000Z",
    read: false,
  };

  it("reads the items and the unread count", () => {
    expect(readNotificationInbox({ items: [item], unread: 3, hasMore: true })).toEqual({
      items: [{ ...item, url: null }],
      unread: 3,
      hasMore: true,
    });
  });

  it("reads a notice with its https link and drops other links", () => {
    const notice = {
      ...item,
      key: "notice:n1",
      kind: "notice",
      portfolioId: null,
      url: "https://seedbook.boogie.ing/terms",
    };
    expect(readNotificationInbox({ items: [notice], unread: 1 }).items).toEqual([notice]);
    expect(
      readNotificationInbox({ items: [{ ...notice, url: "javascript:alert(1)" }] }).items[0]?.url
    ).toBeNull();
    expect(
      readNotificationInbox({ items: [{ ...notice, url: "http://example.com" }] }).items[0]?.url
    ).toBeNull();
  });

  it("drops broken items and falls back to an empty inbox", () => {
    expect(readNotificationInbox({ items: [{ ...item, kind: "summary" }, { key: 1 }] })).toEqual({
      items: [],
      unread: 0,
      hasMore: false,
    });
    expect(readNotificationInbox(null)).toEqual({ items: [], unread: 0, hasMore: false });
  });
});

describe("notice inbox keys", () => {
  it("round-trips a notice id through its inbox key", () => {
    expect(noticeInboxKey("n1")).toBe("notice:n1");
    expect(noticeIdOfInboxKey("notice:n1")).toBe("n1");
  });

  it("does not read asset alert keys or an empty id as a notice", () => {
    expect(noticeIdOfInboxKey("goal:g1:1")).toBeNull();
    expect(noticeIdOfInboxKey("notice:")).toBeNull();
  });
});

describe("inbox paging cursor", () => {
  it("round-trips the last item's time and key", () => {
    const cursor = inboxCursor({ createdAt: "2026-11-27T07:50:00.000Z", key: "notice:a_b" });
    expect(parseInboxCursor(cursor)).toEqual({
      createdAt: "2026-11-27T07:50:00.000Z",
      key: "notice:a_b",
    });
  });

  it("rejects a cursor without a valid time or key", () => {
    expect(parseInboxCursor("nope")).toBeNull();
    expect(parseInboxCursor("2026-11-27T07:50:00.000Z_")).toBeNull();
    expect(parseInboxCursor("yesterday_goal:1")).toBeNull();
    expect(parseInboxCursor(`2026-11-27T07:50:00.000Z_${"k".repeat(300)}`)).toBeNull();
  });

  it("orders newest first, then by key so pages never overlap", () => {
    const a = { createdAt: "2026-11-27T07:50:00.000Z", key: "goal:a" };
    const b = { createdAt: "2026-11-27T07:50:00.000Z", key: "goal:b" };
    const old = { createdAt: "2026-11-20T07:50:00.000Z", key: "goal:z" };
    expect([old, a, b].sort(compareInboxNewestFirst)).toEqual([b, a, old]);
  });
});

describe("parseInboxKeys", () => {
  it("reads the given keys or everything", () => {
    expect(parseInboxKeys({ keys: ["goal:1", "notice:n1"] })).toEqual(["goal:1", "notice:n1"]);
    expect(parseInboxKeys({ all: true })).toBe("all");
  });

  it("rejects bodies that are not a short list of keys", () => {
    expect(parseInboxKeys(null)).toBeNull();
    expect(parseInboxKeys({ keys: "goal:1" })).toBeNull();
    expect(parseInboxKeys({ keys: [""] })).toBeNull();
    expect(parseInboxKeys({ keys: [1] })).toBeNull();
    expect(parseInboxKeys({ keys: Array.from({ length: 51 }, (_, i) => `k${i}`) })).toBeNull();
  });
});

describe("pushDeviceKinds", () => {
  it("registers only notices when every asset alert is off", () => {
    expect(pushDeviceKinds({ assetAlerts: false })).toEqual(["notice"]);
  });

  it("registers asset alerts and notices when asset alerts are on", () => {
    expect(pushDeviceKinds({ assetAlerts: true })).toEqual([
      "goal",
      "drift",
      "rebalancing",
      "notice",
    ]);
  });

  it("accepts notice as a device kind but not as an asset alert kind", () => {
    expect(isPushDeviceKind("notice")).toBe(true);
    expect(isServerNotificationKind("notice")).toBe(false);
  });
});

describe("parseNotificationSettings with the new repeat choices", () => {
  it("accepts every repeat choice the app can send", () => {
    for (const driftRepeat of DRIFT_REPEATS) {
      expect(
        parseNotificationSettings({ ...DEFAULT_NOTIFICATION_SETTINGS, driftRepeat })
      ).not.toBeNull();
    }
  });
});
