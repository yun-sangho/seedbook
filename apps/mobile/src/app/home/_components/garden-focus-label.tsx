import { useMemo } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { homeGoalRows } from "@mobile/features/garden/utils/garden-home";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ContextualFloatingButton } from "@mobile/seed-design/ui/contextual-floating-button";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/** 목표 이름 (홈 목록 행과 같은 이름). 목표가 없으면 "아직 설정된 목표가 없어요". */
function goalName(plant: PortfolioPlantView, portfolios: readonly PortfolioItem[]): string {
  const [row] = homeGoalRows([plant], portfolios).goals;
  return row ? row.title : m.portfolios_plant_no_goal();
}

/**
 * 식물 포커스 때 시트 바로 위에 뜨는 칩: 첫 줄 목표 이름, 둘째 줄 포트폴리오 이름 (홈 목록 행과 같은 순서, 가운데 정렬),
 * 누르면 포트폴리오 상세 (`onOpen`). SEED 칩은 높이가 최소값이라 두 줄이면 그만큼 커진다.
 */
export function GardenFocusLabel({
  plant,
  portfolios,
  onOpen,
  className,
}: {
  plant: PortfolioPlantView;
  portfolios: readonly PortfolioItem[];
  onOpen: () => void;
  className?: string;
}) {
  const copyVersion = useCopyVersion();
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion 은 받은 문구로 다시 만들기 위한 의존성
  const goal = useMemo(() => goalName(plant, portfolios), [copyVersion, plant, portfolios]);
  const name = plant.name || m.home_garden_unnamed_portfolio();
  return (
    <ContextualFloatingButton
      variant="layer"
      onClick={onOpen}
      aria-label={m.home_garden_detail_label({ name })}
      className={className}
    >
      <span className="flex min-w-0 flex-col items-center text-center">
        <span className="t4-bold max-w-full truncate">{goal}</span>
        <span className="t3-regular text-fg-neutral-subtle max-w-full truncate">{name}</span>
      </span>
      <Icon svg={<IconChevronRightLine />} size="x4" />
    </ContextualFloatingButton>
  );
}
