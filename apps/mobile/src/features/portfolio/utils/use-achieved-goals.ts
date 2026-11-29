import { useMemo } from "react";
import { useHarvestStore } from "@mobile/features/garden/stores/harvest-store";
import { plantKindOf } from "@mobile/features/garden/utils/garden-home";
import type { PortfolioItem } from "../types/types";
import { type AchievedGoal, achievedGoals } from "./achieved-goals";

/** 이 포트폴리오가 이룬 목표 — 지금 수확 주기와, 이 포트폴리오의 지난 수확 기록 (`achievedGoals`). */
export function useAchievedGoals(portfolio: PortfolioItem): AchievedGoal[] {
  const harvests = useHarvestStore((s) => s.harvests);
  return useMemo(
    () =>
      achievedGoals(
        {
          kind: plantKindOf(portfolio),
          goalHistory: portfolio.goalHistory,
          fruitGoal: portfolio.fruitGoal,
          wish: portfolio.wish,
          wishHistory: portfolio.wishHistory,
        },
        harvests.filter((h) => h.sourceId === portfolio.id)
      ),
    [portfolio, harvests]
  );
}
