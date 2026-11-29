import { useMemo } from "react";
import type { PortfolioItem } from "../types/types";
import { goalSeasons, type SeasonGoal } from "./goal-seasons";

/** 이 포트폴리오의 목표들 (`goalSeasons`). */
export function useGoalSeasons(portfolio: Pick<PortfolioItem, "id" | "goals">): SeasonGoal[] {
  return useMemo(() => goalSeasons(portfolio), [portfolio]);
}
