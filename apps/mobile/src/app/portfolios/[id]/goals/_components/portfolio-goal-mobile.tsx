"use client";

import { useMemo } from "react";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import type { PlantOptions } from "@mobile/features/garden/plant-3d/plant-options";
import { hashString, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { useAchievedGoals } from "@mobile/features/portfolio/utils/use-achieved-goals";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean } from "@mobile/utils/number-format";
import { useFlow } from "@stackflow/react";

/** 이룬 목표 하나 (`/portfolios/:id/goals/:goal`, 목표 탭에서 누르면). */
export function PortfolioGoalMobile({ id, goalKey }: { id: string; goalKey: string }) {
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title="포트폴리오를 찾을 수 없어요" />;
  return <PortfolioGoalBody portfolio={portfolio} goalKey={goalKey} />;
}

function PortfolioGoalBody({ portfolio, goalKey }: { portfolio: PortfolioItem; goalKey: string }) {
  const goal = useAchievedGoals(portfolio).find((g) => g.key === goalKey);
  if (!goal) return <NotFound title="목표를 찾을 수 없어요" />;
  return <AchievedGoalDetail goal={goal} portfolioId={portfolio.id} />;
}

function NotFound({ title }: { title: string }) {
  const { pop } = useFlow();
  return (
    // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없다 (포트폴리오 상세와 같다)
    <div className="flex min-h-[60dvh] flex-col">
      <ResultSection
        title={title}
        description="삭제되었거나 잘못된 링크일 수 있습니다."
        primaryActionProps={{ children: "돌아가기", onClick: () => pop() }}
      />
    </div>
  );
}

/**
 * 이룬 목표 하나 — 그 목표를 이뤄 된 모습의 3D 식물(정원과 같은 그림, 같은 화분), 무엇이 됐는지, 이룬 날,
 * 목표 금액, 그때 적어 둔 이루면 하고 싶었던 일.
 */
export function AchievedGoalDetail({
  goal,
  portfolioId,
}: {
  goal: AchievedGoal;
  portfolioId: string;
}) {
  const options = useMemo<PlantOptions>(
    () => ({
      stage: goal.stage,
      kind: goal.kind,
      ripe: goal.ripe,
      empty: false,
      rain: 0,
      wilt: 0,
      needsRebalance: false,
      pot: potForPortfolio(portfolioId),
      seed: hashString(portfolioId) % 1000,
    }),
    [goal, portfolioId]
  );
  return (
    <div className="pb-x6">
      <div className="px-x4 pt-x4 pb-x2">
        <Plant3DView id={`${portfolioId}-${goal.key}`} options={options} />
        <p className="t6-bold pt-x3">{goal.label}</p>
      </div>
      <List>
        <ListItem title="이룬 날" suffix={<span className="tabular-nums">{goal.day}</span>} />
        <ListItem
          title="목표 금액"
          suffix={<span className="t5-bold tabular-nums">{numberToKorean(goal.amount)}</span>}
        />
        <ListItem
          title="이루면 하고 싶었던 일"
          suffix={
            goal.wish ? (
              <span>{goal.wish}</span>
            ) : (
              <span className="text-fg-neutral-subtle">적지 않았어요</span>
            )
          }
        />
      </List>
    </div>
  );
}
