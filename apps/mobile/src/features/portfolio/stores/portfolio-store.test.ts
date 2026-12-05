import { onNotificationAskRequest } from "@mobile/features/notifications/utils/notification-asks";
import {
  DEFAULT_DRIFT_MODE,
  DEFAULT_DRIFT_THRESHOLD_PERCENT,
} from "@mobile/features/portfolio/types/constants";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalIdOf, openGoalOf, progressOf } from "@mobile/features/portfolio/utils/goal-progress";
import type { NotificationKind } from "@seedbook/domain/notifications";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePortfolioStore } from "./portfolio-store";

const portfolioById = (id: string) =>
  usePortfolioStore.getState().portfolios.find((p) => p.id === id) as PortfolioItem;
/** 지금 식물 (진행 중 목표를 식물 진행 모양으로). */
const plantOf = (id: string) => progressOf(portfolioById(id));

const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
// jsdom 의 localStorage 는 getter 라 직접 대입할 수 없다.
vi.stubGlobal("localStorage", localStorageMock);

describe("Portfolio Store", () => {
  beforeEach(() => {
    usePortfolioStore.getState().resetStore();
    vi.clearAllMocks();
  });

  describe("Initial State", () => {
    it("starts with empty portfolios", () => {
      const state = usePortfolioStore.getState();
      expect(state.portfolios).toEqual([]);
    });
  });

  describe("addPortfolio", () => {
    it("creates a portfolio with a unique id and color", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      const state = usePortfolioStore.getState();
      expect(state.portfolios).toHaveLength(1);
      expect(state.portfolios[0]!.id).toBe(id);
      expect(state.portfolios[0]!.color).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it("makes portfolio and allocation ids as uuidv7 of the current time", () => {
      const at = Date.UTC(2026, 11, 2, 1, 2, 3, 456);
      vi.useFakeTimers({ now: at, toFake: ["Date"] });
      try {
        const id = usePortfolioStore.getState().addPortfolio();
        usePortfolioStore.getState().addAllocation(id);

        const portfolio = portfolioById(id);
        const ids = [portfolio.id, portfolio.allocations[0]!.id];
        const timeOf = (uuid: string) => Number.parseInt(uuid.replace(/-/g, "").slice(0, 12), 16);
        expect(ids.map((uuid) => uuid[14])).toEqual(["7", "7"]);
        expect(ids.map(timeOf)).toEqual([at, at]);
      } finally {
        vi.useRealTimers();
      }
    });

    it("uses provided name when given", () => {
      usePortfolioStore.getState().addPortfolio("내 전략");
      expect(usePortfolioStore.getState().portfolios[0]!.name).toBe("내 전략");
    });

    it("names the first unnamed portfolio '포트폴리오 1'", () => {
      usePortfolioStore.getState().addPortfolio();
      expect(usePortfolioStore.getState().portfolios[0]!.name).toBe("포트폴리오 1");
    });

    it("numbers subsequent unnamed portfolios sequentially", () => {
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addPortfolio();
      expect(usePortfolioStore.getState().portfolios.map((p) => p.name)).toEqual([
        "포트폴리오 3",
        "포트폴리오 2",
        "포트폴리오 1",
      ]);
    });

    it("does not count custom-named portfolios toward the number", () => {
      usePortfolioStore.getState().addPortfolio("내 전략");
      usePortfolioStore.getState().addPortfolio();
      expect(usePortfolioStore.getState().portfolios[0]!.name).toBe("포트폴리오 1");
    });

    it("creates the portfolio with the stocks and accounts picked in the create flow", () => {
      const id = usePortfolioStore.getState().addPortfolio("노후 준비", {
        allocations: [
          { market: "KOSPI", ticker: "069500", name: "KODEX 200", targetPercent: 60 },
          { market: "KOSPI", ticker: "360750", name: "TIGER 미국S&P500", targetPercent: 40 },
        ],
        accountIds: ["acc-1", "acc-2", "acc-1"],
      });
      const created = portfolioById(id);
      expect(created.name).toBe("노후 준비");
      expect(created.allocations.map((a) => [a.ticker, a.targetPercent])).toEqual([
        ["069500", 60],
        ["360750", 40],
      ]);
      expect(new Set(created.allocations.map((a) => a.id)).size).toBe(2);
      expect(created.accountIds).toEqual(["acc-1", "acc-2"]);
    });

    it("creates with the rebalancing rule picked in the create flow, defaults otherwise", () => {
      const picked = usePortfolioStore
        .getState()
        .addPortfolio("노후 준비", { driftMode: "absolute", driftThresholdPercent: 3 });
      expect(portfolioById(picked).driftMode).toBe("absolute");
      expect(portfolioById(picked).driftThresholdPercent).toBe(3);

      const plain = usePortfolioStore.getState().addPortfolio("성장형");
      expect(portfolioById(plain).driftMode).toBe(DEFAULT_DRIFT_MODE);
      expect(portfolioById(plain).driftThresholdPercent).toBe(DEFAULT_DRIFT_THRESHOLD_PERCENT);
    });

    it("moves accounts picked in the create flow out of the portfolio they were linked to", () => {
      const other = usePortfolioStore.getState().addPortfolio("안정형");
      usePortfolioStore.getState().setPortfolioAccountIds(other, ["acc-1", "acc-3"]);
      const id = usePortfolioStore.getState().addPortfolio("성장형", { accountIds: ["acc-1"] });
      expect(portfolioById(id).accountIds).toEqual(["acc-1"]);
      expect(portfolioById(other).accountIds).toEqual(["acc-3"]);
    });

    it("reuses the smallest number freed by a deleted portfolio", () => {
      usePortfolioStore.getState().addPortfolio();
      const second = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().removePortfolio(second);
      usePortfolioStore.getState().addPortfolio();
      expect(usePortfolioStore.getState().portfolios[0]!.name).toBe("포트폴리오 2");
    });

    it("assigns different colors to subsequent portfolios", () => {
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addPortfolio();
      const colors = usePortfolioStore.getState().portfolios.map((p) => p.color);
      expect(colors[0]).not.toBe(colors[1]);
    });

    it("prepends new portfolios so latest is first", () => {
      usePortfolioStore.getState().addPortfolio("A");
      usePortfolioStore.getState().addPortfolio("B");
      expect(usePortfolioStore.getState().portfolios.map((p) => p.name)).toEqual(["B", "A"]);
    });

    it("initializes accountIds as empty and driftThresholdPercent to default", () => {
      usePortfolioStore.getState().addPortfolio();
      const p = usePortfolioStore.getState().portfolios[0]!;
      expect(p.accountIds).toEqual([]);
      expect(p.driftThresholdPercent).toBe(DEFAULT_DRIFT_THRESHOLD_PERCENT);
    });

    it("measures drift relative to the target by default", () => {
      usePortfolioStore.getState().addPortfolio();
      expect(usePortfolioStore.getState().portfolios[0]!.driftMode).toBe(DEFAULT_DRIFT_MODE);
      expect(DEFAULT_DRIFT_MODE).toBe("relative");
    });
  });

  describe("setDriftMode", () => {
    it("switches how drift is measured", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setDriftMode(id, "absolute");
      expect(usePortfolioStore.getState().portfolios[0]!.driftMode).toBe("absolute");
    });
  });

  describe("rehydrate", () => {
    it("measures drift of portfolios saved without a drift mode relative to the target", () => {
      // biome-ignore lint/suspicious/noExplicitAny: 테스트 대역 — 전역·store 내부 API 에 접근한다.
      const persistApi = (usePortfolioStore as any).persist;
      const onRehydrate = persistApi.getOptions().onRehydrateStorage() as (state: unknown) => void;
      const state = {
        portfolios: [{ id: "old", name: "old", driftThresholdPercent: 5 } as PortfolioItem],
      };

      onRehydrate(state);

      expect(state.portfolios[0]!.driftMode).toBe(DEFAULT_DRIFT_MODE);
    });

    it("makes portfolios saved before plants existed a seed without a goal", () => {
      // biome-ignore lint/suspicious/noExplicitAny: 테스트 대역 — 전역·store 내부 API 에 접근한다.
      const persistApi = (usePortfolioStore as any).persist;
      const onRehydrate = persistApi.getOptions().onRehydrateStorage() as (state: unknown) => void;
      const state = { portfolios: [{ id: "old", name: "old" } as PortfolioItem] };

      onRehydrate(state);

      expect(state.portfolios[0]).toMatchObject({ goals: [], driftSince: null });
    });

    it("drops broken goals saved on the device", () => {
      // biome-ignore lint/suspicious/noExplicitAny: 테스트 대역 — 전역·store 내부 API 에 접근한다.
      const persistApi = (usePortfolioStore as any).persist;
      const onRehydrate = persistApi.getOptions().onRehydrateStorage() as (state: unknown) => void;
      const goal = {
        id: "g1",
        seq: 1,
        stages: [{ amount: 100, reachedAt: null }],
        startValue: null,
        startedAt: null,
        endedAt: null,
        plantKind: "tree",
        increaseUnit: null,
        increaseValue: null,
        wishes: [],
      };
      const state = {
        portfolios: [
          { id: "old", name: "old", goals: [goal, { id: "broken" }] } as unknown as PortfolioItem,
        ],
      };

      onRehydrate(state);

      expect(state.portfolios[0]!.goals).toEqual([goal]);
    });
  });

  describe("plant", () => {
    it("starts a new portfolio as a seed without a goal", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(portfolioById(id).goals).toEqual([]);
      expect(plantOf(id)).toMatchObject({ goalAmount: null, growthStage: 0, goalHistory: [] });
    });

    const NOW = "2026-11-27T06:30:00.000Z";
    const complete = (value: number) => ({ value, pricesComplete: true });
    const evaluation = (value: number, drifting = false) => ({
      value,
      drifting,
      pricesComplete: true,
    });

    it("sets the final goal, heading for the first stage, and clears it", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().setPlantGoal(id, 1_000_000, complete(0))).toBe(true);
      expect(plantOf(id)).toMatchObject({
        goalAmount: 150_000,
        stageGoals: [150_000, 350_000, 650_000, 1_000_000],
      });
      expect(openGoalOf(portfolioById(id))).toMatchObject({
        id: goalIdOf(id, 1),
        seq: 1,
        stages: [150_000, 350_000, 650_000, 1_000_000].map((amount) => ({
          amount,
          reachedAt: null,
        })),
        startValue: 0,
        startedAt: expect.any(String),
        endedAt: null,
      });

      usePortfolioStore.getState().setPlantGoal(id, null, complete(0));
      expect(portfolioById(id).goals).toEqual([]);
      expect(plantOf(id)).toMatchObject({ goalAmount: null, stageGoals: [] });
    });

    it("refuses a goal that breaks the goal rules", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().setPlantGoal(id, 0, complete(0))).toBe(false);
      expect(portfolioById(id).goals).toEqual([]);
    });

    it("refuses a goal not above the current value", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().setPlantGoal(id, 900_000, complete(1_000_000))).toBe(
        false
      );
      expect(usePortfolioStore.getState().setPlantGoal(id, 1_000_000, complete(1_000_000))).toBe(
        false
      );
      expect(usePortfolioStore.getState().setPlantGoal(id, 1_010_000, complete(1_000_000))).toBe(
        true
      );
    });

    it("refuses a goal while prices are loading", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(
        usePortfolioStore.getState().setPlantGoal(id, 1000, { value: 0, pricesComplete: false })
      ).toBe(false);
    });

    it("grows the plants whose goal is reached with the weights on target", () => {
      const reachedId = usePortfolioStore.getState().addPortfolio("reached");
      const shortId = usePortfolioStore.getState().addPortfolio("short");
      const driftingId = usePortfolioStore.getState().addPortfolio("drifting");
      for (const id of [reachedId, shortId, driftingId]) {
        usePortfolioStore.getState().setPlantGoal(id, 1_000_000, complete(0));
      }

      usePortfolioStore.getState().evaluatePlants(
        new Map([
          [reachedId, evaluation(150_000)],
          [shortId, evaluation(50_000)],
          [driftingId, evaluation(150_000, true)],
        ]),
        NOW
      );

      expect(plantOf(reachedId)).toMatchObject({ growthStage: 1, goalAmount: 350_000 });
      expect(plantOf(reachedId).goalHistory).toEqual([{ amount: 150_000, reachedAt: NOW }]);
      expect(plantOf(shortId)).toMatchObject({ growthStage: 0, goalAmount: 150_000 });
      expect(plantOf(driftingId)).toMatchObject({ growthStage: 0, goalAmount: 150_000 });
      // 이탈일은 포트폴리오 기록의 이탈 줄이 정한다 — store 에 쓰지 않는다.
      expect(portfolioById(driftingId).driftSince).toBeNull();
    });

    it("leaves the state untouched when nothing changes", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setPlantGoal(id, 1000, complete(0));
      const before = usePortfolioStore.getState().portfolios;

      usePortfolioStore.getState().evaluatePlants(new Map([[id, evaluation(10)]]), NOW);

      expect(usePortfolioStore.getState().portfolios).toBe(before);
    });
  });

  describe("plant seasons", () => {
    const complete = (value: number) => ({ value, pricesComplete: true });
    const reached = (amount: number) => ({ amount, reachedAt: "2026-11-01T00:00:00.000Z" });
    /** 진행 중 목표의 다섯 단계를 모두 이룬 것으로 (열매가 열림). */
    const ripen = (id: string) => {
      usePortfolioStore.setState((state) => ({
        portfolios: state.portfolios.map((p) =>
          p.id === id
            ? {
                ...p,
                goals: p.goals.map((g) =>
                  g.endedAt === null ? { ...g, stages: [1, 2, 3, 4].map(reached) } : g
                ),
              }
            : p
        ),
      }));
    };
    const plantSeed = (id: string, wish = "제주 여행") =>
      usePortfolioStore
        .getState()
        .plantSeed(
          id,
          { plantKind: "fern", wish, goalAmount: 1_000_000, increase: null },
          complete(0)
        );

    it("starts a new portfolio with no goal and no wish", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(portfolioById(id)).toMatchObject({ goals: [], driftSince: null });
      expect(plantOf(id)).toMatchObject({ season: 1, plantKind: null, wish: "", fruitGoal: null });
    });

    it("keeps how the goal was set: the percent typed", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().plantSeed(
        id,
        {
          plantKind: "tree",
          wish: "",
          goalAmount: 1_100_000,
          increase: { mode: "percent", value: 10 },
        },
        complete(1_000_000)
      );

      expect(openGoalOf(portfolioById(id))).toMatchObject({
        startValue: 1_000_000,
        increaseUnit: "percent",
        increaseValue: 10,
      });
    });

    it("keeps how the goal was set when the goal amount changes: the amount typed in 원", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().plantSeed(
        id,
        {
          plantKind: "tree",
          wish: "",
          goalAmount: 1_100_000,
          increase: { mode: "percent", value: 10 },
        },
        complete(1_000_000)
      );
      usePortfolioStore
        .getState()
        .setPlantGoal(id, 1_500_000, complete(1_000_000), { mode: "amount", value: 50 });

      expect(openGoalOf(portfolioById(id))).toMatchObject({
        increaseUnit: "amount",
        increaseValue: 500_000,
      });
    });

    it("plants a seed: a new goal with its kind, wish and stage goals", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(plantSeed(id)).toBe(true);

      const goal = openGoalOf(portfolioById(id));
      expect(goal).toMatchObject({
        id: goalIdOf(id, 1),
        seq: 1,
        plantKind: "fern",
        startValue: 0,
        startedAt: expect.any(String),
        endedAt: null,
        wishes: [{ id: expect.any(String), text: "제주 여행", writtenAt: goal?.startedAt }],
      });
      expect(goal?.stages.map((stage) => stage.amount)).toEqual([
        150_000, 350_000, 650_000, 1_000_000,
      ]);
    });

    it("refuses a seed whose goal breaks the goal rules", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      const ok = usePortfolioStore
        .getState()
        .plantSeed(
          id,
          { plantKind: "fern", wish: "", goalAmount: 0, increase: null },
          complete(1_000_000)
        );

      expect(ok).toBe(false);
      expect(portfolioById(id).goals).toEqual([]);
    });

    it("refuses a seed with a wish over 100 characters", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(plantSeed(id, "가".repeat(101))).toBe(false);
      expect(portfolioById(id).goals).toEqual([]);
    });

    it("refuses a wish over 100 characters", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);

      expect(usePortfolioStore.getState().setPlantWish(id, "가".repeat(101))).toBe(false);
      expect(usePortfolioStore.getState().setPlantWish(id, "  여행  ")).toBe(true);
      expect(plantOf(id).wish).toBe("여행");
    });

    it("refuses a wish when no goal is in progress (an empty pot has nowhere to keep it)", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().setPlantWish(id, "여행")).toBe(false);
      expect(portfolioById(id).goals).toEqual([]);
    });

    it("keeps each changed wish as its own row on the goal", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);

      usePortfolioStore.getState().setPlantWish(id, "가족 여행");

      expect(openGoalOf(portfolioById(id))?.wishes.map((w) => w.text)).toEqual([
        "제주 여행",
        "가족 여행",
      ]);
      expect(plantOf(id).wishHistory.map((entry) => entry.wish)).toEqual([
        "제주 여행",
        "가족 여행",
      ]);
    });

    it("harvests a ripe plant by ending its goal, back to an empty pot", () => {
      const id = usePortfolioStore.getState().addPortfolio("안정형");
      plantSeed(id);
      ripen(id);

      const harvested = usePortfolioStore.getState().harvestPlant(id);

      expect(harvested).toBe(goalIdOf(id, 1));
      expect(portfolioById(id).goals).toEqual([
        expect.objectContaining({
          id: goalIdOf(id, 1),
          endedAt: expect.any(String),
          stages: [1, 2, 3, 4].map(reached),
          wishes: [expect.objectContaining({ text: "제주 여행", doneAt: null })],
        }),
      ]);
      expect(openGoalOf(portfolioById(id))).toBeNull();
      expect(plantOf(id)).toMatchObject({
        season: 2,
        growthStage: 0,
        goalHistory: [],
        fruitGoal: null,
        wish: "",
      });
    });

    it("plants the next goal after a harvest with the next sequence", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);
      ripen(id);
      usePortfolioStore.getState().harvestPlant(id);

      plantSeed(id, "새 소원");

      expect(portfolioById(id).goals.map((g) => [g.seq, g.endedAt === null])).toEqual([
        [1, false],
        [2, true],
      ]);
      expect(openGoalOf(portfolioById(id))?.id).toBe(goalIdOf(id, 2));
    });

    it("does not harvest before the goal is reached", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);
      const before = usePortfolioStore.getState().portfolios;

      expect(usePortfolioStore.getState().harvestPlant(id)).toBeNull();
      expect(usePortfolioStore.getState().portfolios).toBe(before);
    });

    it("does not harvest an empty pot", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().harvestPlant(id)).toBeNull();
    });

    it("stops a goal in progress — keeps it as ended and goes back to an empty pot", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);

      const stopped = usePortfolioStore.getState().stopGoal(id);

      expect(stopped).toBe(goalIdOf(id, 1));
      expect(portfolioById(id).goals).toEqual([
        expect.objectContaining({ id: goalIdOf(id, 1), endedAt: expect.any(String) }),
      ]);
      expect(openGoalOf(portfolioById(id))).toBeNull();
      expect(plantOf(id)).toMatchObject({ season: 2, growthStage: 0, goalAmount: null });
    });

    it("plants the next goal after a stop with the next sequence", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);
      usePortfolioStore.getState().stopGoal(id);

      plantSeed(id, "새 소원");

      expect(openGoalOf(portfolioById(id))?.id).toBe(goalIdOf(id, 2));
    });

    it("does not stop a ripe goal — it is achieved", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);
      ripen(id);
      const before = usePortfolioStore.getState().portfolios;

      expect(usePortfolioStore.getState().stopGoal(id)).toBeNull();
      expect(usePortfolioStore.getState().portfolios).toBe(before);
    });

    it("does not stop an empty pot", () => {
      const id = usePortfolioStore.getState().addPortfolio();

      expect(usePortfolioStore.getState().stopGoal(id)).toBeNull();
    });

    it("marks the current wish of a goal as done, and undoes it", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      plantSeed(id);
      usePortfolioStore.getState().setPlantWish(id, "가족 여행");
      const goalId = goalIdOf(id, 1);
      const wishes = () => openGoalOf(portfolioById(id))?.wishes ?? [];

      usePortfolioStore.getState().toggleWishDone(id, goalId);

      expect(wishes().map((w) => [w.text, w.doneAt !== null])).toEqual([
        ["제주 여행", false],
        ["가족 여행", true],
      ]);

      usePortfolioStore.getState().toggleWishDone(id, goalId);

      expect(wishes().every((w) => w.doneAt === null)).toBe(true);
    });
  });

  describe("setPortfolioAccountIds", () => {
    it("replaces the accountIds array", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setPortfolioAccountIds(id, ["acc-1", "acc-2"]);
      expect(usePortfolioStore.getState().portfolios[0]!.accountIds).toEqual(["acc-1", "acc-2"]);
    });

    it("deduplicates repeated ids", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setPortfolioAccountIds(id, ["a", "a", "b"]);
      expect(usePortfolioStore.getState().portfolios[0]!.accountIds).toEqual(["a", "b"]);
    });

    it("moves accounts out of any other portfolio they were linked to", () => {
      const other = usePortfolioStore.getState().addPortfolio("other");
      const target = usePortfolioStore.getState().addPortfolio("target");
      usePortfolioStore.getState().setPortfolioAccountIds(other, ["a", "b"]);

      usePortfolioStore.getState().setPortfolioAccountIds(target, ["a"]);

      const byId = (id: string) =>
        usePortfolioStore.getState().portfolios.find((p) => p.id === id)!;
      expect(byId(target).accountIds).toEqual(["a"]);
      expect(byId(other).accountIds).toEqual(["b"]);
    });
  });

  describe("toggleAccountLink", () => {
    it("adds an account id when not present", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().toggleAccountLink(id, "acc-1");
      expect(usePortfolioStore.getState().portfolios[0]!.accountIds).toEqual(["acc-1"]);
    });

    it("removes an account id when already present", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setPortfolioAccountIds(id, ["acc-1", "acc-2"]);
      usePortfolioStore.getState().toggleAccountLink(id, "acc-1");
      expect(usePortfolioStore.getState().portfolios[0]!.accountIds).toEqual(["acc-2"]);
    });

    it("moves the account from the portfolio it was linked to", () => {
      const from = usePortfolioStore.getState().addPortfolio("from");
      const to = usePortfolioStore.getState().addPortfolio("to");
      usePortfolioStore.getState().setPortfolioAccountIds(from, ["acc-1", "acc-2"]);

      usePortfolioStore.getState().toggleAccountLink(to, "acc-1");

      const byId = (id: string) =>
        usePortfolioStore.getState().portfolios.find((p) => p.id === id)!;
      expect(byId(to).accountIds).toEqual(["acc-1"]);
      expect(byId(from).accountIds).toEqual(["acc-2"]);
    });

    it("touches updatedAt of the portfolio the account was moved out of", () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
        const from = usePortfolioStore.getState().addPortfolio("from");
        const to = usePortfolioStore.getState().addPortfolio("to");
        usePortfolioStore.getState().setPortfolioAccountIds(from, ["acc-1"]);

        vi.setSystemTime(new Date("2026-02-01T00:00:00.000Z"));
        usePortfolioStore.getState().toggleAccountLink(to, "acc-1");

        const fromAfter = usePortfolioStore.getState().portfolios.find((p) => p.id === from)!;
        expect(fromAfter.updatedAt).toBe("2026-02-01T00:00:00.000Z");
      } finally {
        vi.useRealTimers();
      }
    });

    it("leaves portfolios that never had the account untouched", () => {
      const untouched = usePortfolioStore.getState().addPortfolio("untouched");
      const to = usePortfolioStore.getState().addPortfolio("to");
      const before = usePortfolioStore.getState().portfolios.find((p) => p.id === untouched);

      usePortfolioStore.getState().toggleAccountLink(to, "acc-1");

      const after = usePortfolioStore.getState().portfolios.find((p) => p.id === untouched);
      expect(after).toBe(before);
    });
  });

  describe("setDriftThreshold", () => {
    it("stores a positive value", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setDriftThreshold(id, 7.5);
      expect(usePortfolioStore.getState().portfolios[0]!.driftThresholdPercent).toBe(7.5);
    });

    it("clamps negative values to 0", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setDriftThreshold(id, -3);
      expect(usePortfolioStore.getState().portfolios[0]!.driftThresholdPercent).toBe(0);
    });

    it("falls back to default on NaN", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setDriftThreshold(id, Number.NaN);
      expect(usePortfolioStore.getState().portfolios[0]!.driftThresholdPercent).toBe(
        DEFAULT_DRIFT_THRESHOLD_PERCENT
      );
    });
  });

  describe("removePortfolio", () => {
    it("removes only the matching portfolio", () => {
      const idA = usePortfolioStore.getState().addPortfolio("A");
      usePortfolioStore.getState().addPortfolio("B");
      usePortfolioStore.getState().removePortfolio(idA);
      const remaining = usePortfolioStore.getState().portfolios;
      expect(remaining).toHaveLength(1);
      expect(remaining[0]!.name).toBe("B");
    });
  });

  describe("updatePortfolio", () => {
    it("updates a single field", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().updatePortfolio(id, "color", "#123456");
      expect(usePortfolioStore.getState().portfolios[0]!.color).toBe("#123456");
    });

    it("touches updatedAt on update", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      const before = usePortfolioStore.getState().portfolios[0]!.updatedAt;
      // ensure clock can move
      vi.useFakeTimers();
      vi.setSystemTime(new Date(Date.now() + 1000));
      usePortfolioStore.getState().updatePortfolio(id, "name", "Renamed");
      const after = usePortfolioStore.getState().portfolios[0]!.updatedAt;
      expect(after).not.toBe(before);
      vi.useRealTimers();
    });
  });

  describe("addAllocation", () => {
    it("appends a blank allocation by default", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      const allocations = usePortfolioStore.getState().portfolios[0]!.allocations;
      expect(allocations).toHaveLength(1);
      expect(allocations[0]!).toMatchObject({
        market: "",
        ticker: "",
        name: "",
        targetPercent: 0,
      });
      expect(typeof allocations[0]!.id).toBe("string");
    });

    it("accepts initial values", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id, {
        market: "KOSPI",
        ticker: "005930",
        name: "삼성전자",
        targetPercent: 60,
      });
      expect(usePortfolioStore.getState().portfolios[0]!.allocations[0]!).toMatchObject({
        market: "KOSPI",
        ticker: "005930",
        name: "삼성전자",
        targetPercent: 60,
      });
    });

    it("assigns a unique id per allocation", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      usePortfolioStore.getState().addAllocation(id);
      const ids = usePortfolioStore.getState().portfolios[0]!.allocations.map((a) => a.id);
      expect(new Set(ids).size).toBe(2);
    });
  });

  describe("updateAllocation", () => {
    it("parses string targetPercent via parseNumericString", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      const aId = usePortfolioStore.getState().portfolios[0]!.allocations[0]!.id;
      usePortfolioStore.getState().updateAllocation(id, aId, "targetPercent", "12.5");
      expect(usePortfolioStore.getState().portfolios[0]!.allocations[0]!.targetPercent).toBe(12.5);
    });

    it("treats empty string as 0", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      const aId = usePortfolioStore.getState().portfolios[0]!.allocations[0]!.id;
      usePortfolioStore.getState().updateAllocation(id, aId, "targetPercent", "30");
      usePortfolioStore.getState().updateAllocation(id, aId, "targetPercent", "");
      expect(usePortfolioStore.getState().portfolios[0]!.allocations[0]!.targetPercent).toBe(0);
    });

    it("updates a non-numeric field directly", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      const aId = usePortfolioStore.getState().portfolios[0]!.allocations[0]!.id;
      usePortfolioStore.getState().updateAllocation(id, aId, "name", "수정됨");
      expect(usePortfolioStore.getState().portfolios[0]!.allocations[0]!.name).toBe("수정됨");
    });
  });

  describe("removeAllocation", () => {
    it("removes only the matching allocation", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id, { ticker: "005930" });
      usePortfolioStore.getState().addAllocation(id, { ticker: "000660" });
      const firstId = usePortfolioStore.getState().portfolios[0]!.allocations[0]!.id;
      usePortfolioStore.getState().removeAllocation(id, firstId);
      const allocations = usePortfolioStore.getState().portfolios[0]!.allocations;
      expect(allocations).toHaveLength(1);
      expect(allocations[0]!.ticker).toBe("000660");
    });
  });

  describe("resetStore", () => {
    it("returns store to initial state", () => {
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().resetStore();
      const state = usePortfolioStore.getState();
      expect(state.portfolios).toEqual([]);
    });
  });

  describe("notification asks — right after the user's action, never from state", () => {
    const complete = (value: number) => ({ value, pricesComplete: true });
    let asks: NotificationKind[];
    let stop: () => void;
    beforeEach(() => {
      asks = [];
      stop = onNotificationAskRequest((kind) => asks.push(kind));
    });
    afterEach(() => stop());

    it("asks about goals after planting a seed", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore
        .getState()
        .plantSeed(
          id,
          { plantKind: "fern", wish: "", goalAmount: 1_000_000, increase: null },
          complete(0)
        );
      expect(asks).toEqual(["goal"]);
    });

    it("asks about goals after setting a goal amount, not after clearing it or a refused amount", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().setPlantGoal(id, 0, complete(0));
      expect(asks).toEqual([]);
      usePortfolioStore.getState().setPlantGoal(id, 1_000_000, complete(0));
      expect(asks).toEqual(["goal"]);
      usePortfolioStore.getState().setPlantGoal(id, null, complete(0));
      expect(asks).toEqual(["goal"]);
    });

    it("asks about drift after saving a target weight above 0", () => {
      const id = usePortfolioStore.getState().addPortfolio();
      usePortfolioStore.getState().addAllocation(id);
      expect(asks).toEqual([]);
      usePortfolioStore.getState().addAllocation(id, { ticker: "005930", targetPercent: 60 });
      expect(asks).toEqual(["drift"]);

      const aId = usePortfolioStore.getState().portfolios[0]!.allocations[0]!.id;
      usePortfolioStore.getState().updateAllocation(id, aId, "targetPercent", 0);
      usePortfolioStore.getState().updateAllocation(id, aId, "name", "수정됨");
      expect(asks).toEqual(["drift"]);
      usePortfolioStore.getState().updateAllocation(id, aId, "targetPercent", 30);
      expect(asks).toEqual(["drift", "drift"]);
    });

    it("does not ask about drift when a portfolio is created, even with weights", () => {
      // 만들자마자 상세 위에 묻지 않는다 — 나중에 상세에서 비중을 고쳐 저장할 때 묻는다.
      usePortfolioStore.getState().addPortfolio("비중 있음", {
        allocations: [
          { market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 50 },
          { market: "KOSPI", ticker: "000660", name: "SK하이닉스", targetPercent: 50 },
        ],
      });
      expect(asks).toEqual([]);
    });

    it("does not ask when portfolios are loaded with goals and weights (sync, new device)", () => {
      usePortfolioStore.setState({
        portfolios: [
          {
            ...usePortfolioStore.getState().portfolios[0],
            allocations: [{ targetPercent: 60 }],
          } as never,
        ],
      });
      expect(asks).toEqual([]);
    });
  });

  describe("replaceAllocations", () => {
    const kodex = { market: "KOSPI", ticker: "069500", name: "KODEX 200", targetPercent: 60 };
    const tiger = {
      market: "KOSPI",
      ticker: "360750",
      name: "TIGER 미국S&P500",
      targetPercent: 40,
    };
    const samsung = { market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 30 };

    it("keeps the ids of stocks that stay, adds new ones and drops removed ones", () => {
      const id = usePortfolioStore.getState().addPortfolio("A", { allocations: [kodex, tiger] });
      const kodexId = portfolioById(id).allocations[0]!.id;

      usePortfolioStore
        .getState()
        .replaceAllocations(id, [{ ...kodex, targetPercent: 70 }, samsung]);

      const after = portfolioById(id).allocations;
      expect(after.map((a) => [a.ticker, a.targetPercent])).toEqual([
        ["069500", 70],
        ["005930", 30],
      ]);
      expect(after[0]!.id).toBe(kodexId);
      expect(after[1]!.id).not.toBe(kodexId);
    });

    it("asks about drift notifications once a weight is set", () => {
      const asked: NotificationKind[] = [];
      const off = onNotificationAskRequest((kind) => asked.push(kind));
      const id = usePortfolioStore.getState().addPortfolio("A");
      usePortfolioStore.getState().replaceAllocations(id, [kodex]);
      off();
      expect(asked).toEqual(["drift"]);
    });
  });
});
