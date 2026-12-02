import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import { RebalanceMark } from "@mobile/features/garden/components/rebalance-mark";
import { PLANT_STAGES } from "@mobile/features/garden/plant-3d/plant-options";
import { plantKindOf, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { progressOf } from "@mobile/features/portfolio/utils/goal-progress";
import { Box } from "@seed-design/react";

/** 아바타 크기 대비 `!` 배지 크기 (정원 목록: 44px 아바타 → 16px 배지). */
const BADGE_RATIO = 16 / 44;

/** 2D 식물을 그리는 데 필요한 포트폴리오 값. */
export type PortfolioPlantLook = Pick<PortfolioItem, "id" | "goals">;

/**
 * 포트폴리오를 나타내는 2D 식물. 정원과 같은 규칙(단계, `potForPortfolio` 화분 색, `plantKindOf`
 * 나무·고사리, 열매)이라 같은 포트폴리오는 어디서나 같은 모습이다. `needsRebalance` 면 정원처럼 오른쪽
 * 위에 작은 원형 `!`.
 */
export function PortfolioPlantAvatar({
  portfolio,
  size,
  needsRebalance = false,
  rain = 0,
}: {
  portfolio: PortfolioPlantLook;
  size: number;
  needsRebalance?: boolean;
  /** 비 (시장 하락, `plantRain`). 식물 상태를 아는 화면만 넘긴다. */
  rain?: number;
}) {
  // 지금 식물 = 진행 중 목표 (없으면 빈 화분).
  const plant = progressOf({ goals: portfolio.goals, driftSince: null });
  return (
    <span className="relative inline-flex shrink-0 align-middle">
      <PlantAvatar
        stage={PLANT_STAGES[plant.growthStage]}
        pot={potForPortfolio(portfolio.id)}
        kind={plantKindOf(portfolio)}
        ripe={plant.fruitGoal !== null}
        empty={plant.growthStage === 0 && plant.goalAmount === null}
        rain={rain}
        size={size}
      />
      {needsRebalance && (
        // 화분 모서리에서 x0_5 만큼 밖으로 (SEED bleed — Tailwind 음수 위치·여백 유틸리티는 SEED 테마에 없다).
        <Box
          as="span"
          position="absolute"
          top={0}
          right={0}
          bleedTop="x0_5"
          bleedRight="x0_5"
          display="flex"
        >
          <RebalanceMark size={Math.round(size * BADGE_RATIO)} />
        </Box>
      )}
    </span>
  );
}
