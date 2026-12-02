import { useMemo } from "react";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { goalSeasons, type SeasonGoal } from "./goal-seasons";

/** 이 포트폴리오의 목표들 (`goalSeasons`). */
export function useGoalSeasons(portfolio: Pick<PortfolioItem, "id" | "goals">): SeasonGoal[] {
  const copyVersion = useCopyVersion();
  // 단계 이름은 카탈로그 문구라 문구가 바뀌면 다시 만든다.
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion 은 받은 문구로 다시 만들기 위한 의존성
  return useMemo(() => goalSeasons(portfolio), [copyVersion, portfolio]);
}
