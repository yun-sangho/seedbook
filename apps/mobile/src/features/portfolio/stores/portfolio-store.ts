import {
  ACCOUNT_COLORS,
  COLOR_FAMILIES,
  DEFAULT_ACCOUNT_COLOR,
} from "@mobile/features/investments/types/constants";
import { requestNotificationAsk } from "@mobile/features/notifications/utils/notification-asks";
import {
  DEFAULT_DRIFT_MODE,
  DEFAULT_DRIFT_THRESHOLD_PERCENT,
} from "@mobile/features/portfolio/types/constants";
import type {
  DriftMode,
  PlantKind,
  PortfolioAllocation,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import type { GoalIncreaseValue } from "@mobile/features/portfolio/utils/goal-presets";
import {
  currentWishOf,
  endOpenGoal,
  openGoalOf,
  progressOf,
  withOpenGoalIncrease,
  withProgress,
} from "@mobile/features/portfolio/utils/goal-progress";
import { setSeasonGoal } from "@mobile/features/portfolio/utils/plant-season";
import { createHybridStorage } from "@mobile/lib/hybrid-storage";
import { getNextColor as getNextColorUtil } from "@mobile/utils/color-selection";
import { parseNumericString } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { uuidv7 } from "@seedbook/domain/uuid-v7";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  changePlantWish,
  evaluatePlant,
  nextGoalError,
  type PlantEvaluation,
  startPlantSeason,
  wishError,
} from "../utils/plant-season";
import type { PortfolioValuation } from "../utils/portfolio-plant";
import { readGoals } from "../utils/read-goals";

const nowIso = () => new Date().toISOString();

const getNextColor = (existing: PortfolioItem[]): string => {
  const used = existing.map((p) => p.color).filter(Boolean);
  return getNextColorUtil(used, ACCOUNT_COLORS, COLOR_FAMILIES);
};

/** 새 포트폴리오 기본 이름 ("포트폴리오 N") 중 아직 쓰이지 않은 가장 작은 N 을 고른다. */
export const nextDefaultName = (existing: Pick<PortfolioItem, "name">[]): string => {
  const used = new Set(existing.map((p) => p.name));
  let n = 1;
  while (used.has(m.portfolios_new_default_name({ n }))) n++;
  return m.portfolios_new_default_name({ n });
};

/** 포트폴리오 만들기에서 고른 종목 비중 (id 는 만들 때 붙인다). */
export type NewAllocation = Pick<
  PortfolioAllocation,
  "market" | "ticker" | "name" | "targetPercent"
>;

/** 포트폴리오를 만들 때 같이 정하는 것 (포트폴리오 만들기 단계에서 고른 값). */
export interface NewPortfolioInit {
  allocations?: NewAllocation[];
  /** 연결할 계좌. 다른 포트폴리오에 연결돼 있던 계좌는 그 포트폴리오에서 빠진다. */
  accountIds?: string[];
  /** 리밸런싱 기준 (없으면 기본값). */
  driftMode?: DriftMode;
  driftThresholdPercent?: number;
}

interface PortfolioState {
  portfolios: PortfolioItem[];

  /** 포트폴리오를 만든다 — 이름이 비면 기본 이름. 종목·계좌를 같이 주면 한 번의 변경으로 같이 넣는다. */
  addPortfolio: (name?: string, init?: NewPortfolioInit) => string;
  removePortfolio: (id: string) => void;
  updatePortfolio: (id: string, field: "name" | "color", value: string) => void;

  addAllocation: (
    portfolioId: string,
    initial?: Partial<Pick<PortfolioAllocation, "market" | "ticker" | "name" | "targetPercent">>
  ) => void;
  updateAllocation: (
    portfolioId: string,
    allocationId: string,
    field: keyof PortfolioAllocation,
    value: string | number
  ) => void;
  removeAllocation: (portfolioId: string, allocationId: string) => void;
  /**
   * 종목 비중을 통째로 바꾼다 (종목 추가·비중 수정 화면의 저장). 같은 종목(시장·코드)은 비중 id 를 그대로
   * 두고, 새 종목은 새 id, 빠진 종목은 지운다.
   */
  replaceAllocations: (portfolioId: string, allocations: NewAllocation[]) => void;

  setPortfolioAccountIds: (portfolioId: string, accountIds: string[]) => void;
  toggleAccountLink: (portfolioId: string, accountId: string) => void;
  setDriftThreshold: (portfolioId: string, value: number) => void;
  setDriftMode: (portfolioId: string, mode: DriftMode) => void;
  /**
   * 식물의 지금 목표 금액 (원, 4단계면 열매 목표) 을 정한다. `null` 이면 목표를 지운다. 지금 평가
   * (`valuation`) 로 본 규칙(`nextGoalError`: 1원 이상, 시세 다 옴, 열매 전, 지금 평가금액보다 큼)에 어긋나면 바꾸지 않고 false.
   */
  setPlantGoal: (
    portfolioId: string,
    amount: number | null,
    valuation: Pick<PortfolioValuation, "value" | "pricesComplete">,
    /** 목표를 정한 방식과 적은 값 (목표 레코드 `increaseUnit`·`increaseValue`). 모르면 null. */
    increase?: GoalIncreaseValue | null
  ) => boolean;
  /**
   * 포트폴리오 평가 (id → 평가) 로 식물을 평가한다 (`evaluatePlant`: 목표를 이룬 식물은 한 단계 자라고,
   * 이탈 시작일을 기록·해제한다). 바뀐 것이 없으면 상태를 바꾸지 않는다 (동기화 대기열에도 남지 않는다).
   */
  evaluatePlants: (evaluations: ReadonlyMap<string, PlantEvaluation>, now?: string) => void;
  /**
   * 씨앗 심기 — 새 목표 (식물 종류·소원·목표 금액, 시작일 = 지금). 소원·목표가 규칙(`wishError`·
   * `nextGoalError`)에 어긋나면 바꾸지 않고 false.
   */
  plantSeed: (
    portfolioId: string,
    input: {
      plantKind: PlantKind;
      wish: string;
      goalAmount: number;
      /** 목표를 정한 방식과 적은 값 (목표 레코드 `increaseUnit`·`increaseValue`). */
      increase: GoalIncreaseValue | null;
    },
    valuation: Pick<PortfolioValuation, "value" | "pricesComplete">
  ) => boolean;
  /** 소원을 고친다 (언제든, 소원 이력에 남는다). 규칙에 어긋나면 false. */
  setPlantWish: (portfolioId: string, wish: string) => boolean;
  /**
   * 열매가 열린 식물을 수확한다 — 진행 중 목표를 끝내(`endedAt`) 기록으로 남기고 빈 화분으로 되돌린다. 끝낸
   * 목표 id 를 돌려주고, 익지 않았으면 아무것도 바꾸지 않고 null.
   */
  harvestPlant: (portfolioId: string) => string | null;
  /**
   * 진행 중 목표를 중지한다 — 지우지 않고 끝내(`endedAt`) 지난 목표로 남기고 빈 화분으로 되돌린다. 못 이룬 단계가
   * 남아 있어 수확과 갈린다 (`goalSeasons` 의 `stopped`). 끝낸 목표 id 를 돌려주고, 진행 중 목표가 없거나 열매가
   * 열렸으면(수확할 것) 아무것도 바꾸지 않고 null.
   */
  stopGoal: (portfolioId: string) => string | null;
  /** 목표의 지금 소원을 "했어요" 로 표시하거나 되돌린다. */
  toggleWishDone: (portfolioId: string, goalId: string) => void;

  resetStore: () => void;
}

const touch = (p: PortfolioItem): PortfolioItem => ({ ...p, updatedAt: nowIso() });

/** 리밸런싱 기준 숫자는 0 이상 (숫자가 아니면 기본값). */
const clampDriftThreshold = (value: number) =>
  Number.isFinite(value) ? Math.max(0, value) : DEFAULT_DRIFT_THRESHOLD_PERCENT;

/**
 * 한 계좌는 하나의 포트폴리오에만 연결된다 — 다른 포트폴리오에 연결하면 기존 연결에서
 * 빠진다. 해당 계좌가 없던 포트폴리오는 같은 참조를 그대로 돌려준다.
 */
const withoutAccounts = (p: PortfolioItem, accountIds: Set<string>): PortfolioItem =>
  p.accountIds.some((id) => accountIds.has(id))
    ? touch({ ...p, accountIds: p.accountIds.filter((id) => !accountIds.has(id)) })
    : p;

export const usePortfolioStore = create<PortfolioState>()(
  persist(
    (set, get) => ({
      portfolios: [],

      addPortfolio: (name, init) => {
        const { portfolios } = get();
        const id = uuidv7();
        const allocations: PortfolioAllocation[] = (init?.allocations ?? []).map((a) => ({
          id: uuidv7(),
          market: a.market,
          ticker: a.ticker,
          name: a.name,
          targetPercent: a.targetPercent,
        }));
        const accountIds = Array.from(new Set(init?.accountIds ?? []));
        const newPortfolio: PortfolioItem = {
          id,
          name: name && name.trim().length > 0 ? name.trim() : nextDefaultName(portfolios),
          color: getNextColor(portfolios),
          allocations,
          accountIds,
          driftMode: init?.driftMode ?? DEFAULT_DRIFT_MODE,
          driftThresholdPercent: clampDriftThreshold(
            init?.driftThresholdPercent ?? DEFAULT_DRIFT_THRESHOLD_PERCENT
          ),
          goals: [],
          driftSince: null,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        const moved = new Set(accountIds);
        set({
          portfolios: [newPortfolio, ...portfolios.map((p) => withoutAccounts(p, moved))],
        });
        // 만들 때는 비중 이탈 알림을 묻지 않는다 — 막 만든 포트폴리오 상세 위에 팝업이 뜨지 않게. 비중을 고쳐 저장할 때 묻는다.
        return id;
      },

      removePortfolio: (id) => {
        set((state) => ({
          portfolios: state.portfolios.filter((p) => p.id !== id),
        }));
      },

      updatePortfolio: (id, field, value) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === id ? touch({ ...p, [field]: value }) : p
          ),
        }));
      },

      addAllocation: (portfolioId, initial) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            const newAllocation: PortfolioAllocation = {
              id: uuidv7(),
              market: initial?.market ?? "",
              ticker: initial?.ticker ?? "",
              name: initial?.name ?? "",
              targetPercent: initial?.targetPercent ?? 0,
            };
            return touch({ ...p, allocations: [...p.allocations, newAllocation] });
          }),
        }));
        if ((initial?.targetPercent ?? 0) > 0) requestNotificationAsk("drift");
      },

      updateAllocation: (portfolioId, allocationId, field, value) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            const allocations = p.allocations.map((a) => {
              if (a.id !== allocationId) return a;
              if (field === "targetPercent") {
                const num =
                  typeof value === "string"
                    ? value === ""
                      ? 0
                      : parseNumericString(value)
                    : value;
                return { ...a, targetPercent: Number.isFinite(num) ? num : 0 };
              }
              return { ...a, [field]: value };
            });
            return touch({ ...p, allocations });
          }),
        }));
        if (field !== "targetPercent") return;
        const saved = get()
          .portfolios.find((p) => p.id === portfolioId)
          ?.allocations.find((a) => a.id === allocationId);
        if (saved && saved.targetPercent > 0) requestNotificationAsk("drift");
      },

      removeAllocation: (portfolioId, allocationId) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId
              ? touch({ ...p, allocations: p.allocations.filter((a) => a.id !== allocationId) })
              : p
          ),
        }));
      },

      replaceAllocations: (portfolioId, next) => {
        const allocationKey = (a: Pick<PortfolioAllocation, "market" | "ticker">) =>
          `${a.market}:${a.ticker}`;
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            const idByKey = new Map(p.allocations.map((a) => [allocationKey(a), a.id]));
            const allocations: PortfolioAllocation[] = next.map((a) => ({
              id: idByKey.get(allocationKey(a)) ?? uuidv7(),
              market: a.market,
              ticker: a.ticker,
              name: a.name,
              targetPercent: a.targetPercent,
            }));
            return touch({ ...p, allocations });
          }),
        }));
        if (next.some((a) => a.targetPercent > 0)) requestNotificationAsk("drift");
      },

      setPortfolioAccountIds: (portfolioId, accountIds) => {
        const unique = Array.from(new Set(accountIds));
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId
              ? touch({ ...p, accountIds: unique })
              : withoutAccounts(p, new Set(unique))
          ),
        }));
      },

      toggleAccountLink: (portfolioId, accountId) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return withoutAccounts(p, new Set([accountId]));
            const has = p.accountIds.includes(accountId);
            const next = has
              ? p.accountIds.filter((id) => id !== accountId)
              : [...p.accountIds, accountId];
            return touch({ ...p, accountIds: next });
          }),
        }));
      },

      setDriftThreshold: (portfolioId, value) => {
        const clamped = clampDriftThreshold(value);
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId ? touch({ ...p, driftThresholdPercent: clamped }) : p
          ),
        }));
      },

      setDriftMode: (portfolioId, mode) => {
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId ? touch({ ...p, driftMode: mode }) : p
          ),
        }));
      },

      setPlantGoal: (portfolioId, amount, valuation, increase = null) => {
        const portfolio = get().portfolios.find((p) => p.id === portfolioId);
        if (!portfolio) return false;
        const progress = progressOf(portfolio);
        if (amount !== null && nextGoalError(progress, amount, valuation)) return false;
        const now = nowIso();
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId
              ? touch(
                  withOpenGoalIncrease(
                    withProgress(p, setSeasonGoal(progressOf(p), amount, valuation.value), now),
                    increase
                  )
                )
              : p
          ),
        }));
        if (amount !== null) requestNotificationAsk("goal");
        return true;
      },

      evaluatePlants: (evaluations, now = nowIso()) => {
        const { portfolios } = get();
        const next = portfolios.map((p) => {
          const evaluation = evaluations.get(p.id);
          if (evaluation === undefined) return p;
          const progress = progressOf(p);
          const evaluated = evaluatePlant(progress, evaluation, now);
          return evaluated === progress ? p : touch(withProgress(p, evaluated, now));
        });
        if (next.some((p, i) => p !== portfolios[i])) set({ portfolios: next });
      },

      plantSeed: (portfolioId, input, valuation) => {
        if (wishError(input.wish)) return false;
        const portfolio = get().portfolios.find((p) => p.id === portfolioId);
        if (!portfolio) return false;
        const now = nowIso();
        const seeded = startPlantSeason(progressOf(portfolio), input, now);
        if (nextGoalError(seeded, input.goalAmount, valuation)) return false;
        const planted = setSeasonGoal(seeded, input.goalAmount, valuation.value);
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId
              ? touch(withOpenGoalIncrease(withProgress(p, planted, now), input.increase))
              : p
          ),
        }));
        requestNotificationAsk("goal");
        return true;
      },

      setPlantWish: (portfolioId, wish) => {
        if (wishError(wish)) return false;
        // 소원은 진행 중 목표에 둔다 — 빈 화분은 씨앗 심기에서 적는다.
        const portfolio = get().portfolios.find((p) => p.id === portfolioId);
        if (!portfolio || openGoalOf(portfolio) === null) return false;
        const now = nowIso();
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            const progress = progressOf(p);
            const next = changePlantWish(progress, wish, now);
            return next === progress ? p : touch(withProgress(p, next, now));
          }),
        }));
        return true;
      },

      harvestPlant: (portfolioId) => {
        const portfolio = get().portfolios.find((p) => p.id === portfolioId);
        if (!portfolio) return null;
        const open = openGoalOf(portfolio);
        if (!open || progressOf(portfolio).fruitGoal === null) return null;
        const now = nowIso();
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId ? touch(endOpenGoal(p, now)) : p
          ),
        }));
        return open.id;
      },

      stopGoal: (portfolioId) => {
        const portfolio = get().portfolios.find((p) => p.id === portfolioId);
        if (!portfolio) return null;
        const open = openGoalOf(portfolio);
        if (!open || progressOf(portfolio).fruitGoal !== null) return null;
        const now = nowIso();
        set((state) => ({
          portfolios: state.portfolios.map((p) =>
            p.id === portfolioId ? touch(endOpenGoal(p, now)) : p
          ),
        }));
        return open.id;
      },

      toggleWishDone: (portfolioId, goalId) => {
        const now = nowIso();
        set((state) => ({
          portfolios: state.portfolios.map((p) => {
            if (p.id !== portfolioId) return p;
            return touch({
              ...p,
              goals: p.goals.map((g) => {
                if (g.id !== goalId) return g;
                const current = currentWishOf(g);
                if (!current) return g;
                return {
                  ...g,
                  wishes: g.wishes.map((w) =>
                    w.id === current.id ? { ...w, doneAt: w.doneAt === null ? now : null } : w
                  ),
                };
              }),
            });
          }),
        }));
      },

      resetStore: () => {
        set({ portfolios: [] });
      },
    }),
    {
      name: "portfolio-storage",
      storage: createJSONStorage(() => createHybridStorage("portfolio-storage")),
      partialize: (state) => ({
        portfolios: state.portfolios,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        state.portfolios = (state.portfolios ?? []).map((p, i) => ({
          ...p,
          color: p.color || ACCOUNT_COLORS[i % ACCOUNT_COLORS.length] || DEFAULT_ACCOUNT_COLOR,
          allocations: p.allocations ?? [],
          accountIds: p.accountIds ?? [],
          driftMode: p.driftMode ?? DEFAULT_DRIFT_MODE,
          driftThresholdPercent: p.driftThresholdPercent ?? DEFAULT_DRIFT_THRESHOLD_PERCENT,
          // 목표가 생기기 전 포트폴리오는 빈 화분이다.
          goals: readGoals(p.goals),
          driftSince: p.driftSince ?? null,
          createdAt: p.createdAt ?? nowIso(),
          updatedAt: p.updatedAt ?? nowIso(),
        }));
      },
    }
  )
);
