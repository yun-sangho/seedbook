import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { GOAL_INCREASE_UNIT, type GoalIncreaseValue } from "./goal-presets";
import type { PortfolioPlantView } from "./portfolio-plant-view";

/** 목표를 정한 방식 그대로의 이름 — "+10% 더 모으기"·"+300만원 더 모으기". */
export function goalIncreaseLabel(increase: GoalIncreaseValue): string {
  return increase.mode === "percent"
    ? m.portfolios_detail_plant_increase_percent({
        percent: increase.value.toLocaleString("ko-KR", { maximumFractionDigits: 2 }),
      })
    : m.portfolios_detail_plant_increase_amount({
        amount: numberToKorean(increase.value * GOAL_INCREASE_UNIT),
      });
}

/**
 * 막대 아래 남은 금액 — "다음 단계 1,050만원까지 84만원 남았어요" (다음 단계가 마지막이면 "목표까지"). `short` 면 다음
 * 단계 금액을 빼고 "다음 단계까지 84만원 남았어요". 목표가 없거나 금액은 닿았는데 기준을 벗어나 자라지 못하면 없다
 * (막대가 "비중을 맞추면 자라요" 라고 말한다).
 */
export function goalRemainingText(
  plant: Pick<PortfolioPlantView, "goalAmount" | "finalGoalAmount" | "remainingToNextStage">,
  { short = false }: { short?: boolean } = {}
): string | null {
  const { goalAmount, finalGoalAmount, remainingToNextStage } = plant;
  if (goalAmount === null || finalGoalAmount === null || remainingToNextStage === null) return null;
  if (remainingToNextStage <= 0) return null;
  const to =
    goalAmount < finalGoalAmount
      ? short
        ? m.portfolios_detail_plant_to_next_stage_short()
        : m.portfolios_detail_plant_to_next_stage({ amount: numberToKorean(goalAmount) })
      : m.portfolios_detail_plant_to_goal();
  return m.portfolios_detail_plant_remaining({
    target: to,
    amount:
      numberToKorean(remainingToNextStage) || m.portfolios_detail_plant_remaining_under_unit(),
  });
}
