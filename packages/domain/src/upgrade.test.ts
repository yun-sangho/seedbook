import { describe, expect, it } from "vitest";
import { deriveRecordId } from "./define-record";
import { goal } from "./records/goal";
import { type UpgradeRecord, upgradeRecords } from "./upgrade";
import { uuidv5 } from "./uuid-v5";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const at = (day: string) => `2026-${day}T00:00:00.000Z`;
const reached = (amount: number, day: string) => ({ amount, reachedAt: at(day) });
const goalId = (seq: number) => deriveRecordId(goal, { parentId: P, fields: { seq } });

function portfolio(values: Record<string, unknown>): UpgradeRecord {
  return {
    type: "portfolio",
    id: P,
    parentId: null,
    values: { name: "안정형", color: "#000", driftSince: null, ...values },
  };
}

function harvest(values: Record<string, unknown>): UpgradeRecord {
  return {
    type: "harvest",
    id: uuidv5(P, `season:${values.season}`),
    parentId: null,
    values: {
      sourceType: "portfolio",
      sourceId: P,
      sourceName: "안정형",
      plantKind: "tree",
      wish: "",
      plantName: "",
      wishHistory: [],
      doneAt: null,
      ...values,
    },
  };
}

const byType = (records: UpgradeRecord[], type: string) => records.filter((r) => r.type === type);

describe("upgradeRecords 3 → 4 (goals)", () => {
  it("keeps the portfolio without its plant fields", () => {
    const [p] = upgradeRecords(
      [
        portfolio({
          goalAmount: null,
          growthStage: 0,
          season: 1,
          plantName: "몽글이",
          stageGoals: [],
        }),
      ],
      3
    );
    expect(p).toEqual(portfolio({}));
  });

  it("makes no goal for an empty pot", () => {
    const out = upgradeRecords(
      [portfolio({ goalAmount: null, growthStage: 0, stageGoals: [] })],
      3
    );
    expect(byType(out, "goal")).toEqual([]);
  });

  it("turns the growing plant into the goal in progress", () => {
    const out = upgradeRecords(
      [
        portfolio({
          season: 2,
          plantKind: "fern",
          growthStage: 2,
          goalAmount: 300,
          stageGoals: [100, 200, 300, 400, 500],
          stageBase: 50,
          goalHistory: [reached(100, "02-01"), reached(200, "03-01")],
          fruitGoal: null,
          wish: "제주",
          wishHistory: [{ wish: "제주", at: at("01-15") }],
        }),
      ],
      3
    );
    expect(byType(out, "goal")).toEqual([
      {
        type: "goal",
        id: goalId(2),
        parentId: P,
        values: {
          seq: 2,
          stages: [
            { amount: 100, reachedAt: at("02-01") },
            { amount: 200, reachedAt: at("03-01") },
            { amount: 300, reachedAt: null },
            { amount: 400, reachedAt: null },
            { amount: 500, reachedAt: null },
          ],
          startValue: 50,
          startedAt: at("01-15"),
          endedAt: null,
          plantKind: "fern",
        },
      },
    ]);
    expect(byType(out, "wish")).toEqual([
      {
        type: "wish",
        id: uuidv5(goalId(2), "wish:0"),
        parentId: goalId(2),
        values: { text: "제주", writtenAt: at("01-15"), doneAt: null },
      },
    ]);
  });

  it("keeps a ripe fruit as the fifth stage reached", () => {
    const out = upgradeRecords(
      [
        portfolio({
          growthStage: 4,
          goalAmount: null,
          stageGoals: [1, 2, 3, 4, 5],
          goalHistory: [
            reached(1, "01-01"),
            reached(2, "02-01"),
            reached(3, "03-01"),
            reached(4, "04-01"),
          ],
          fruitGoal: reached(5, "05-01"),
        }),
      ],
      3
    );
    const [g] = byType(out, "goal");
    const stages = (g?.values.stages ?? []) as { reachedAt: string | null }[];
    expect(stages.map((s) => s.reachedAt)).toEqual([
      at("01-01"),
      at("02-01"),
      at("03-01"),
      at("04-01"),
      at("05-01"),
    ]);
  });

  it("builds stages from the goals of a plant set one stage at a time", () => {
    const out = upgradeRecords(
      [
        portfolio({
          growthStage: 1,
          goalAmount: 250,
          stageGoals: [],
          goalHistory: [reached(100, "02-01")],
          fruitGoal: null,
        }),
      ],
      3
    );
    expect(byType(out, "goal")[0]?.values.stages).toEqual([
      { amount: 100, reachedAt: at("02-01") },
      { amount: 250, reachedAt: null },
    ]);
  });

  it("turns each harvest into a finished goal of its portfolio, with its wishes", () => {
    const out = upgradeRecords(
      [
        portfolio({ season: 3, goalAmount: null, growthStage: 0, stageGoals: [] }),
        harvest({
          season: 1,
          goals: [
            reached(1, "01-01"),
            reached(2, "02-01"),
            reached(3, "03-01"),
            reached(4, "04-01"),
            reached(5, "05-01"),
          ],
          harvestedAt: at("05-03"),
          wish: "노트북",
          wishHistory: [
            { wish: "가방", at: at("01-01") },
            { wish: "노트북", at: at("02-10") },
          ],
          doneAt: at("06-01"),
        }),
        harvest({ season: 2, goals: [reached(9, "08-01")], harvestedAt: at("09-01") }),
      ],
      3
    );
    const goals = byType(out, "goal");
    expect(goals.map((g) => [g.id, g.values.seq, g.values.endedAt, g.values.startedAt])).toEqual([
      [goalId(1), 1, at("05-03"), at("01-01")],
      // 앞 목표를 수확한 날부터 시작한 것으로 본다.
      [goalId(2), 2, at("09-01"), at("05-03")],
    ]);
    expect(byType(out, "wish").map((w) => [w.parentId, w.values])).toEqual([
      [goalId(1), { text: "가방", writtenAt: at("01-01"), doneAt: null }],
      [goalId(1), { text: "노트북", writtenAt: at("02-10"), doneAt: at("06-01") }],
    ]);
    expect(byType(out, "harvest")).toEqual([]);
  });

  it("drops harvests whose portfolio is gone (a deleted portfolio's goals go with it)", () => {
    const out = upgradeRecords(
      [harvest({ season: 1, goals: [reached(1, "01-01")], harvestedAt: at("02-01") })],
      3
    );
    expect(out).toEqual([]);
  });

  it("keeps a wish set before wish history existed", () => {
    const out = upgradeRecords(
      [
        portfolio({
          goalAmount: 100,
          stageGoals: [100],
          growthStage: 0,
          wish: "여행",
          wishHistory: [],
        }),
      ],
      3
    );
    expect(byType(out, "wish").map((w) => w.values)).toEqual([
      { text: "여행", writtenAt: null, doneAt: null },
    ]);
  });

  it("is a no-op for records already at the current version", () => {
    const records = [portfolio({})];
    expect(upgradeRecords(records, 4)).toBe(records);
  });

  it("upgrades files from before goals existed too", () => {
    const out = upgradeRecords([portfolio({ goalAmount: 100, growthStage: 0 })], 1);
    expect(byType(out, "goal")[0]?.values.stages).toEqual([{ amount: 100, reachedAt: null }]);
  });
});

describe("upgradeRecords — device-only portfolios", () => {
  it("gives a goal id to a portfolio whose id is not a UUID", () => {
    const out = upgradeRecords(
      [
        {
          type: "portfolio",
          id: "local-1",
          parentId: null,
          values: {
            name: "기기",
            color: "#000",
            goalAmount: 100,
            stageGoals: [100],
            growthStage: 0,
          },
        },
      ],
      3
    );
    const [g] = out.filter((r) => r.type === "goal");
    expect(g?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-/);
    expect(g?.parentId).toBe("local-1");
  });
});
