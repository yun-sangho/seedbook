import { describe, expect, it } from "vitest";
import { INITIAL_PLANT_PROGRESS } from "../types/constants";
import type { PlantProgress } from "../types/types";
import {
  accountLossRain,
  advancePlant,
  changePlantWish,
  driftDays,
  nextGoalError,
  nextGoalErrorMessage,
  planStageGoals,
  plantRain,
  plantWilt,
  seasonGoalPercent,
  seasonGoalState,
  setSeasonGoal,
  stageMarkPercents,
  startPlantSeason,
  trackDriftSince,
  WISH_MAX_LENGTH,
  wishError,
  wishHistoryNewestFirst,
} from "./plant-season";

const NOW = "2026-11-28T06:30:00.000Z";
/** 2026-11-28 00:00 KST. */
const KST_TODAY = "2026-11-27T15:00:00.000Z";

function progress(partial: Partial<PlantProgress> = {}): PlantProgress {
  return { ...INITIAL_PLANT_PROGRESS, ...partial };
}

const reached = (amount: number) => ({ amount, reachedAt: "2026-11-01T00:00:00.000Z" });
const THREE_GOALS = [100_000, 200_000, 300_000].map(reached);
const FOUR_GOALS = [...THREE_GOALS, reached(400_000)];

const evaluation = (
  value: number,
  overrides: { pricesComplete?: boolean; drifting?: boolean } = {}
) => ({
  value,
  pricesComplete: true,
  drifting: false,
  ...overrides,
});

describe("nextGoalError", () => {
  const valuation = { value: 1_000_000, pricesComplete: true };

  it("accepts a goal above the current value", () => {
    expect(nextGoalError(progress(), 1_000_001, valuation)).toBeNull();
    expect(nextGoalError(progress(), 1_050_000, valuation)).toBeNull();
  });

  it.each([1, 900_000, 1_000_000])("rejects %s, not above the current value", (amount) => {
    expect(nextGoalError(progress(), amount, valuation)).toBe("not-above-value");
  });

  it("takes any goal of 1원 or more without linked accounts (value 0)", () => {
    expect(nextGoalError(progress(), 1, { value: 0, pricesComplete: true })).toBeNull();
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects %s", (amount) => {
    expect(nextGoalError(progress(), amount, valuation)).toBe("invalid");
  });

  it("waits for prices before accepting a goal", () => {
    expect(nextGoalError(progress(), 5_000_000, { value: 0, pricesComplete: false })).toBe(
      "prices-loading"
    );
  });

  it("rejects a goal once the goal is reached (gold flowers)", () => {
    const p = progress({ growthStage: 4, goalHistory: FOUR_GOALS, fruitGoal: reached(400_000) });

    expect(nextGoalError(p, 5_000_000, valuation)).toBe("ripe");
  });

  it("explains each error", () => {
    expect(nextGoalErrorMessage("invalid")).toBe("목표 금액을 1만원 이상으로 입력해 주세요");
    expect(nextGoalErrorMessage("ripe")).toBe("목표를 달성했어요 — 다음 목표를 정해요");
    expect(nextGoalErrorMessage("prices-loading")).toBe("시세를 불러오는 중이에요");
    expect(nextGoalErrorMessage("not-above-value")).toBe("지금 평가금액보다 큰 금액을 적어 주세요");
  });
});

describe("advancePlant", () => {
  it("grows one stage when the goal is reached within the target weights", () => {
    const grown = advancePlant(progress({ goalAmount: 100_000 }), evaluation(100_000), NOW);

    expect(grown).toMatchObject({
      growthStage: 1,
      goalAmount: null,
      goalHistory: [{ amount: 100_000, reachedAt: NOW }],
    });
  });

  it("does not grow while the weights are off target", () => {
    const p = progress({ goalAmount: 100_000 });

    expect(advancePlant(p, evaluation(200_000, { drifting: true }), NOW)).toBe(p);
  });

  it("does not grow before every price has arrived", () => {
    const p = progress({ goalAmount: 100_000 });

    expect(advancePlant(p, evaluation(200_000, { pricesComplete: false }), NOW)).toBe(p);
  });

  it("does not grow below the goal", () => {
    const p = progress({ goalAmount: 100_000 });

    expect(advancePlant(p, evaluation(99_999), NOW)).toBe(p);
  });

  it("stays without a goal", () => {
    const p = progress();

    expect(advancePlant(p, evaluation(1_000_000), NOW)).toBe(p);
  });

  it("reaches the goal by growing into flowers (the fourth and last stage)", () => {
    const p = progress({ growthStage: 3, goalHistory: THREE_GOALS, goalAmount: 400_000 });

    const done = advancePlant(p, evaluation(400_000), NOW);

    expect(done).toMatchObject({
      growthStage: 4,
      goalAmount: null,
      goalHistory: [...THREE_GOALS, { amount: 400_000, reachedAt: NOW }],
      fruitGoal: { amount: 400_000, reachedAt: NOW },
    });
  });

  it("keeps a reached goal as it is", () => {
    const p = progress({ growthStage: 4, goalHistory: FOUR_GOALS, fruitGoal: reached(400_000) });

    expect(advancePlant(p, evaluation(9_000_000), NOW)).toBe(p);
  });

  describe("with the season's stage goals", () => {
    const STAGE_GOALS = [115_000, 135_000, 165_000, 200_000];
    const planted = progress({ goalAmount: 115_000, stageGoals: STAGE_GOALS });

    it("heads for the next stage goal after growing", () => {
      const grown = advancePlant(planted, evaluation(120_000), NOW);

      expect(grown).toMatchObject({ growthStage: 1, goalAmount: 135_000 });
    });

    it("grows several stages at once when the amount passed them", () => {
      const grown = advancePlant(planted, evaluation(170_000), NOW);

      expect(grown).toMatchObject({
        growthStage: 3,
        goalAmount: 200_000,
        goalHistory: [
          { amount: 115_000, reachedAt: NOW },
          { amount: 135_000, reachedAt: NOW },
          { amount: 165_000, reachedAt: NOW },
        ],
      });
    });

    it("reaches the goal (flowers) when the final goal is reached", () => {
      const grown = advancePlant(planted, evaluation(200_000), NOW);

      expect(grown).toMatchObject({
        growthStage: 4,
        goalAmount: null,
        fruitGoal: { amount: 200_000, reachedAt: NOW },
      });
    });

    it("picks up the next stage goal an older app cleared after growing", () => {
      const cleared = progress({
        growthStage: 1,
        goalHistory: [reached(115_000)],
        goalAmount: null,
        stageGoals: STAGE_GOALS,
      });

      expect(advancePlant(cleared, evaluation(100_000), NOW).goalAmount).toBe(135_000);
    });
  });
});

describe("planStageGoals", () => {
  it("spreads the steps from today's amount to the goal, small first and larger later", () => {
    expect(planStageGoals(progress(), 2_000_000, 1_000_000)).toEqual([
      1_150_000, 1_350_000, 1_650_000, 2_000_000,
    ]);
  });

  it("keeps the goals already reached and spreads only the rest", () => {
    const grown = progress({
      growthStage: 2,
      goalHistory: [reached(1_150_000), reached(1_350_000)],
    });

    const goals = planStageGoals(grown, 2_000_000, 1_400_000);

    expect(goals.slice(0, 2)).toEqual([1_150_000, 1_350_000]);
    expect(goals.at(-1)).toBe(2_000_000);
    expect(goals).toHaveLength(4);
    const steps = goals.slice(2).map((g, i, all) => g - (all[i - 1] ?? 1_400_000));
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it("puts every step at the goal when the goal is below today's amount", () => {
    expect(planStageGoals(progress(), 900_000, 1_000_000)).toEqual([
      900_000, 900_000, 900_000, 900_000,
    ]);
  });

  it("rounds the steps up to 10,000 won", () => {
    const goals = planStageGoals(progress(), 1_234_567, 1_000_000);

    expect(goals.slice(0, 3).every((g) => g % 10_000 === 0)).toBe(true);
    expect(goals.at(-1)).toBe(1_234_567);
  });

  it("never lets a step pass the final goal", () => {
    const goals = planStageGoals(progress(), 15_000, 10_000);

    expect(goals.every((g, i) => g <= 15_000 && g >= (goals[i - 1] ?? 0))).toBe(true);
  });
});

describe("setSeasonGoal", () => {
  it("sets the final goal and heads for the first stage", () => {
    const next = setSeasonGoal(progress(), 2_000_000, 1_000_000);

    expect(next.stageGoals).toEqual([1_150_000, 1_350_000, 1_650_000, 2_000_000]);
    expect(next.goalAmount).toBe(1_150_000);
  });

  it("remembers the amount the stages start from", () => {
    expect(setSeasonGoal(progress(), 2_000_000, 1_000_000).stageBase).toBe(1_000_000);
  });

  it("clears the goals", () => {
    const next = setSeasonGoal(
      progress({ goalAmount: 4, stageGoals: [1, 2, 3, 4], stageBase: 0 }),
      null,
      0
    );

    expect(next).toMatchObject({ goalAmount: null, stageGoals: [], stageBase: null });
  });
});

describe("seasonGoalPercent", () => {
  it("counts the growth since planting toward the final goal", () => {
    const planted = progress({ stageBase: 1_000_000, stageGoals: [1, 2, 3, 4, 2_000_000] });

    expect(seasonGoalPercent(planted, 1_000_000)).toBe(0);
    expect(seasonGoalPercent(planted, 1_250_000)).toBe(25);
    expect(seasonGoalPercent(planted, 2_500_000)).toBe(100);
    expect(seasonGoalPercent(planted, 900_000)).toBe(0);
  });

  it("measures from zero for a plant set before stages existed", () => {
    expect(seasonGoalPercent(progress({ goalAmount: 1_000_000 }), 750_000)).toBe(75);
  });

  it("is null without a goal", () => {
    expect(seasonGoalPercent(progress(), 750_000)).toBeNull();
  });
});

describe("stageMarkPercents", () => {
  it("places each step before the last on the bar from the start to the final goal", () => {
    const planted = progress({
      stageBase: 1_000_000,
      stageGoals: [1_150_000, 1_350_000, 1_650_000, 2_000_000],
    });

    expect(stageMarkPercents(planted)).toEqual([15, 35, 65]);
  });

  it("measures from zero for a plant set before stages existed", () => {
    expect(stageMarkPercents(progress({ stageGoals: [500_000, 1_000_000] }))).toEqual([50]);
  });

  it("has no marks for a single goal or no goal", () => {
    expect(stageMarkPercents(progress({ goalAmount: 1_000_000 }))).toEqual([]);
    expect(stageMarkPercents(progress())).toEqual([]);
  });

  it("drops steps at the start or the final goal", () => {
    const planted = progress({
      stageBase: 1_000_000,
      stageGoals: [1_000_000, 2_000_000, 2_000_000],
    });

    expect(stageMarkPercents(planted)).toEqual([]);
  });
});

describe("seasonGoalState", () => {
  it("needs a goal for a seed", () => {
    expect(seasonGoalState(progress(), evaluation(0))).toBe("needs-goal");
  });

  it("is set while growing toward the goal", () => {
    expect(seasonGoalState(progress({ goalAmount: 100_000 }), evaluation(50_000))).toBe("set");
  });

  it("is blocked by drift when the goal is reached but the weights are off", () => {
    const state = seasonGoalState(
      progress({ goalAmount: 100_000 }),
      evaluation(100_000, { drifting: true })
    );

    expect(state).toBe("blocked-by-drift");
  });

  it("is set while drifting below the goal", () => {
    const state = seasonGoalState(
      progress({ goalAmount: 100_000 }),
      evaluation(50_000, { drifting: true })
    );

    expect(state).toBe("set");
  });

  it("is ripe (gold flowers) once the goal is reached, even while drifting", () => {
    const p = progress({ growthStage: 4, goalHistory: FOUR_GOALS, fruitGoal: reached(400_000) });

    expect(seasonGoalState(p, evaluation(0, { drifting: true }))).toBe("ripe");
  });
});

describe("trackDriftSince", () => {
  it("starts counting at the start of today (KST) when drift is first seen", () => {
    const next = trackDriftSince(progress(), true, NOW);

    expect(next.driftSince).toBe(KST_TODAY);
  });

  it("keeps the first day while still drifting", () => {
    const p = progress({ driftSince: "2026-11-20T15:00:00.000Z" });

    expect(trackDriftSince(p, true, NOW)).toBe(p);
  });

  it("clears the day once back within target", () => {
    const p = progress({ driftSince: "2026-11-20T15:00:00.000Z" });

    expect(trackDriftSince(p, false, NOW).driftSince).toBeNull();
  });

  it("returns the same progress when within target and not drifting before", () => {
    const p = progress();

    expect(trackDriftSince(p, false, NOW)).toBe(p);
  });
});

describe("driftDays", () => {
  it("is zero without drift", () => {
    expect(driftDays(null, NOW)).toBe(0);
  });

  it("is zero on the first day", () => {
    expect(driftDays(KST_TODAY, NOW)).toBe(0);
  });

  it("counts KST calendar days, including days the app was closed", () => {
    // 11-21 00:00 KST → 11-28 15:30 KST.
    expect(driftDays("2026-11-20T15:00:00.000Z", NOW)).toBe(7);
  });

  it("counts a day once KST midnight passes", () => {
    // 11-27 23:59 KST 에 시작 → 11-28 00:01 KST.
    expect(driftDays("2026-11-27T14:59:00.000Z", "2026-11-27T15:01:00.000Z")).toBe(1);
  });

  it("is zero for an unreadable or future date", () => {
    expect(driftDays("not-a-date", NOW)).toBe(0);
    expect(driftDays("2026-12-01T15:00:00.000Z", NOW)).toBe(0);
  });
});

describe("plantWilt", () => {
  it.each([
    [0, 0],
    [6, 0],
    [7, 0.35],
    [13, 0.35],
    [14, 0.7],
    [27, 0.7],
    [28, 1],
    [400, 1],
  ])("is %s days → %s", (days, wilt) => {
    expect(plantWilt(days)).toBe(wilt);
  });
});

describe("reached goal", () => {
  // 수확은 진행 중 목표를 끝내는 것이다 (store `harvestPlant`) — 여기서는 목표를 이루면 바로 수확할 수 있는지만 본다.
  it("can harvest right after the last goal is reached (no ripening step)", () => {
    const tree = progress({ growthStage: 3, goalHistory: THREE_GOALS, goalAmount: 400_000 });

    const flowers = advancePlant(tree, evaluation(400_000), NOW);

    expect(seasonGoalState(flowers, evaluation(400_000))).toBe("ripe");
  });

  it("is not ripe before the last goal is reached", () => {
    const tree = progress({ growthStage: 3, goalHistory: THREE_GOALS, goalAmount: 400_000 });

    expect(seasonGoalState(tree, evaluation(300_000))).toBe("set");
  });
});

describe("startPlantSeason", () => {
  it("sets the plant kind and the wish", () => {
    const next = startPlantSeason(progress(), { plantKind: "fern", wish: "  여행  " }, NOW);

    expect(next).toMatchObject({ plantKind: "fern", wish: "여행" });
  });

  it("starts the wish history with the first wish", () => {
    const next = startPlantSeason(
      progress({ wishHistory: [{ wish: "지난 소원", at: "2026-01-01T00:00:00.000Z" }] }),
      { plantKind: "tree", wish: "여행" },
      NOW
    );

    expect(next.wishHistory).toEqual([{ wish: "여행", at: NOW }]);
  });

  it("starts an empty wish history when no wish was written", () => {
    const next = startPlantSeason(progress(), { plantKind: "tree", wish: "  " }, NOW);

    expect(next.wishHistory).toEqual([]);
  });
});

describe("changePlantWish", () => {
  const planted = progress({
    wish: "여행",
    wishHistory: [{ wish: "여행", at: "2026-11-01T00:00:00.000Z" }],
  });

  it("changes the wish and adds it to the history", () => {
    const next = changePlantWish(planted, "  가족 여행 ", NOW);

    expect(next.wish).toBe("가족 여행");
    expect(next.wishHistory).toEqual([
      { wish: "여행", at: "2026-11-01T00:00:00.000Z" },
      { wish: "가족 여행", at: NOW },
    ]);
  });

  it("records clearing the wish", () => {
    const next = changePlantWish(planted, "", NOW);

    expect(next.wish).toBe("");
    expect(next.wishHistory.at(-1)).toEqual({ wish: "", at: NOW });
  });

  it("leaves the plant as it is when the wish did not change", () => {
    expect(changePlantWish(planted, " 여행 ", NOW)).toBe(planted);
  });

  it("keeps the wish written before the history existed", () => {
    const legacy = progress({ wish: "여행" });

    const next = changePlantWish(legacy, "가족 여행", NOW);

    expect(next.wishHistory).toEqual([
      { wish: "여행", at: null },
      { wish: "가족 여행", at: NOW },
    ]);
  });
});

describe("wishHistoryNewestFirst", () => {
  it("lists the wishes newest first", () => {
    const entries = wishHistoryNewestFirst(
      progress({
        wish: "가족 여행",
        wishHistory: [
          { wish: "여행", at: "2026-11-01T00:00:00.000Z" },
          { wish: "가족 여행", at: NOW },
        ],
      })
    );

    expect(entries.map((e) => e.wish)).toEqual(["가족 여행", "여행"]);
  });

  it("shows a wish written before the history existed without a date", () => {
    expect(wishHistoryNewestFirst(progress({ wish: "여행" }))).toEqual([
      { wish: "여행", at: null },
    ]);
  });

  it("is empty for a plant without a wish", () => {
    expect(wishHistoryNewestFirst(progress())).toEqual([]);
  });
});

describe("wishError", () => {
  it("accepts an empty wish", () => {
    expect(wishError("")).toBeNull();
  });

  it("rejects a wish longer than the limit", () => {
    expect(wishError("가".repeat(WISH_MAX_LENGTH))).toBeNull();
    expect(wishError("가".repeat(WISH_MAX_LENGTH + 1))).toBe("too-long");
  });
});

describe("accountLossRain", () => {
  it("is 0 when no account is below its principal", () => {
    expect(accountLossRain(null)).toBe(0);
    expect(accountLossRain(0)).toBe(0);
    expect(accountLossRain(12)).toBe(0);
  });

  it("starts with any loss and is heaviest at -20%", () => {
    expect(accountLossRain(-0.5)).toBeGreaterThan(0);
    expect(accountLossRain(-10)).toBeCloseTo(0.5);
    expect(accountLossRain(-20)).toBe(1);
    expect(accountLossRain(-60)).toBe(1);
  });
});

describe("plantRain", () => {
  it("is 0 without a reached goal", () => {
    expect(plantRain(10, null, true)).toBe(0);
  });

  it("is 0 when the value is at or above the last reached goal", () => {
    expect(plantRain(1000, 1000, true)).toBe(0);
    expect(plantRain(1200, 1000, true)).toBe(0);
  });

  it("ignores a drop of 5% or less", () => {
    expect(plantRain(960, 1000, true)).toBe(0);
    expect(plantRain(950, 1000, true)).toBe(0);
  });

  it("gets heavier from 5% to 20% below the last goal", () => {
    expect(plantRain(875, 1000, true)).toBeCloseTo(0.5);
    expect(plantRain(800, 1000, true)).toBe(1);
    expect(plantRain(100, 1000, true)).toBe(1);
  });

  it("is 0 before every price has arrived", () => {
    expect(plantRain(500, 1000, false)).toBe(0);
  });
});
