import { kindForPortfolio } from "@mobile/features/garden/utils/garden-home";
import type { GoalItem } from "@mobile/features/portfolio/types/types";
import { goalIdOf } from "@mobile/features/portfolio/utils/goal-progress";
import { describe, expect, it } from "vitest";
import { achievedGoals, goalPeriod, goalSeasons, pastGoals } from "./goal-seasons";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";

const stage = (amount: number, reachedAt: string | null = null) => ({ amount, reachedAt });
const wish = (id: string, text: string, writtenAt: string | null) => ({
  id,
  text,
  writtenAt,
  doneAt: null,
});

function goal(partial: Partial<GoalItem> = {}): GoalItem {
  const seq = partial.seq ?? 1;
  return {
    id: goalIdOf(P, seq),
    seq,
    stages: [],
    startValue: null,
    startedAt: null,
    endedAt: null,
    plantKind: "tree",
    increaseUnit: null,
    increaseValue: null,
    wishes: [],
    ...partial,
  };
}

/** 열매까지 이뤄 수확한 목표. */
function harvested(partial: Partial<GoalItem> = {}): GoalItem {
  return goal({
    startedAt: "2026-01-01T00:00:00.000Z",
    stages: [
      stage(100, "2026-02-01T00:00:00.000Z"),
      stage(200, "2026-03-01T00:00:00.000Z"),
      stage(300, "2026-04-01T00:00:00.000Z"),
      stage(400, "2026-05-01T00:00:00.000Z"),
      stage(500, "2026-06-01T00:00:00.000Z"),
    ],
    endedAt: "2026-06-03T00:00:00.000Z",
    wishes: [wish("w1", "노트북", "2026-01-01T00:00:00.000Z")],
    ...partial,
  });
}

const portfolio = (goals: GoalItem[] = []) => ({ id: P, goals });

describe("goalSeasons", () => {
  it("has no goal before a seed is planted", () => {
    expect(goalSeasons(portfolio())).toEqual([]);
  });

  it("makes one goal of a whole season — its final amount, with the stages as its progress", () => {
    const inProgress = goal({
      startedAt: "2026-09-01T00:00:00.000Z",
      stages: [
        stage(1_000_000, "2026-10-01T00:00:00.000Z"),
        stage(2_000_000, "2026-11-01T00:00:00.000Z"),
        stage(3_000_000),
        stage(4_000_000),
        stage(5_000_000),
      ],
      wishes: [wish("w1", "제주 여행", "2026-09-01T00:00:00.000Z")],
    });

    const [current] = goalSeasons(portfolio([inProgress]));

    expect(current).toEqual({
      key: inProgress.id,
      amount: 5_000_000,
      status: "in-progress",
      startDay: "2026.09.01",
      endDay: null,
      steps: [
        { label: "새싹", amount: 1_000_000, day: "2026.10.01" },
        { label: "묘목", amount: 2_000_000, day: "2026.11.01" },
      ],
      stage: "sapling",
      kind: "tree",
      ripe: false,
      wish: "제주 여행",
    });
  });

  it("says the current goal can be harvested once the fruit is ripe", () => {
    const [current] = goalSeasons(portfolio([harvested({ endedAt: null })]));

    expect(current).toEqual(
      expect.objectContaining({ amount: 500, status: "ripe", ripe: true, stage: "bloom" })
    );
    expect(current?.steps.map((step) => step.label)).toEqual([
      "새싹",
      "묘목",
      "나무",
      "꽃",
      "열매",
    ]);
  });

  it("lists each harvested goal as a reached goal, from planting to harvest", () => {
    const done = harvested();

    const [past] = goalSeasons(portfolio([done]));

    expect(past).toEqual(
      expect.objectContaining({
        key: done.id,
        amount: 500,
        status: "harvested",
        startDay: "2026.01.01",
        endDay: "2026.06.03",
        stage: "bloom",
        ripe: true,
        wish: "노트북",
      })
    );
    expect(past?.steps.map((step) => step.label)).toEqual(["새싹", "묘목", "나무", "꽃", "열매"]);
  });

  it("says a goal ended before all its stages were reached was stopped, as grown as it got", () => {
    const stopped = goal({
      startedAt: "2026-01-01T00:00:00.000Z",
      stages: [stage(100, "2026-02-01T00:00:00.000Z"), stage(200), stage(300)],
      endedAt: "2026-03-01T00:00:00.000Z",
    });

    const [past] = goalSeasons(portfolio([stopped]));

    expect(past).toEqual(
      expect.objectContaining({
        status: "stopped",
        endDay: "2026.03.01",
        stage: "sprout",
        ripe: false,
        amount: 300,
      })
    );
  });

  it("shows the latest wish written for the goal", () => {
    const changed = harvested({
      wishes: [
        wish("w2", "부모님과 노트북", "2026-03-01T00:00:00.000Z"),
        wish("w1", "노트북", "2026-01-01T00:00:00.000Z"),
      ],
    });

    expect(goalSeasons(portfolio([changed]))[0]?.wish).toBe("부모님과 노트북");
  });

  it("leaves the start unknown when the goal does not know when it was planted", () => {
    const [past] = goalSeasons(portfolio([harvested({ startedAt: null })]));

    expect(past?.startDay).toBeNull();
  });

  it("uses the kind the garden shows for this portfolio when no kind was chosen", () => {
    const [current] = goalSeasons(portfolio([goal({ plantKind: null, stages: [stage(900)] })]));

    expect(current?.kind).toBe(kindForPortfolio(P));
  });

  it("puts the goal in progress first, then harvested goals newest first", () => {
    const first = harvested({ seq: 1 });
    const second = harvested({ seq: 2, endedAt: "2026-09-01T00:00:00.000Z" });
    const current = goal({ seq: 3, stages: [stage(900)] });

    const rows = goalSeasons(portfolio([first, second, current]));

    expect(rows.map((row) => row.key)).toEqual([current.id, second.id, first.id]);
  });
});

describe("pastGoals", () => {
  it("keeps only harvested goals, newest first", () => {
    const first = harvested({ seq: 1 });
    const second = harvested({ seq: 2, endedAt: "2026-09-01T00:00:00.000Z" });
    const current = goal({ seq: 3, stages: [stage(900)] });

    const rows = pastGoals(goalSeasons(portfolio([first, second, current])));

    expect(rows.map((row) => row.key)).toEqual([second.id, first.id]);
  });

  it("leaves out a ripe goal that has not been harvested yet", () => {
    const ripe = harvested({ endedAt: null });

    expect(pastGoals(goalSeasons(portfolio([ripe])))).toEqual([]);
  });

  it("keeps stopped goals with the harvested ones", () => {
    const done = harvested({ seq: 1 });
    const stopped = goal({ seq: 2, stages: [stage(900)], endedAt: "2026-09-01T00:00:00.000Z" });

    const rows = pastGoals(goalSeasons(portfolio([done, stopped])));

    expect(rows.map((row) => row.key)).toEqual([stopped.id, done.id]);
  });
});

describe("achievedGoals", () => {
  it("keeps only harvested goals — a stopped goal was not achieved", () => {
    const done = harvested({ seq: 1 });
    const stopped = goal({ seq: 2, stages: [stage(900)], endedAt: "2026-09-01T00:00:00.000Z" });

    const rows = achievedGoals(goalSeasons(portfolio([done, stopped])));

    expect(rows.map((row) => row.key)).toEqual([done.id]);
  });
});

describe("goalPeriod", () => {
  it("runs from the start to 진행 중 while in progress", () => {
    expect(goalPeriod({ startDay: "2026.09.01", endDay: null, status: "in-progress" })).toBe(
      "2026.09.01 ~ 진행 중"
    );
  });

  it("runs from the start to the harvest", () => {
    expect(goalPeriod({ startDay: "2026.01.01", endDay: "2026.06.03", status: "harvested" })).toBe(
      "2026.01.01 ~ 2026.06.03"
    );
  });

  it("says the fruit can be harvested", () => {
    expect(goalPeriod({ startDay: "2026.01.01", endDay: null, status: "ripe" })).toBe(
      "2026.01.01 ~ 목표를 달성했어요"
    );
  });

  it("shows only the end when the start is unknown", () => {
    expect(goalPeriod({ startDay: null, endDay: "2026.06.03", status: "harvested" })).toBe(
      "~ 2026.06.03"
    );
  });
});
