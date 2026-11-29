import { useMemo } from "react";
import { useHarvestStore } from "@mobile/features/garden/stores/harvest-store";
import { plantKindOf } from "@mobile/features/garden/utils/garden-home";
import type { PortfolioItem } from "../types/types";
import { goalSeasons, type SeasonGoal } from "./goal-seasons";

/** 이 포트폴리오의 목표들 — 지금 목표 + 지난 수확 주기 (`goalSeasons`). */
export function useGoalSeasons(portfolio: PortfolioItem): SeasonGoal[] {
  const harvests = useHarvestStore((s) => s.harvests);
  return useMemo(
    () =>
      goalSeasons(
        { ...portfolio, kind: plantKindOf(portfolio) },
        harvests.filter((h) => h.sourceId === portfolio.id)
      ),
    [portfolio, harvests]
  );
}
