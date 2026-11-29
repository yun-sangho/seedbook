"use client";

import { Fragment } from "react";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import type { PotColor } from "@mobile/features/garden/plant-3d/plant-options";
import { potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { useAchievedGoals } from "@mobile/features/portfolio/utils/use-achieved-goals";
import { List, ListDivider, ListItem } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean } from "@mobile/utils/number-format";
import { useFlow } from "@stackflow/react";

/** 포트폴리오의 이룬 목표 (`/portfolios/:id/goals`, 목표 탭 → 이룬 목표 모두 보기). */
export function PortfolioGoalsMobile({ id }: { id: string }) {
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  const { pop } = useFlow();
  if (!portfolio) {
    return (
      <div className="flex min-h-[60dvh] flex-col">
        <ResultSection
          title="포트폴리오를 찾을 수 없어요"
          description="삭제되었거나 잘못된 링크일 수 있습니다."
          primaryActionProps={{ children: "돌아가기", onClick: () => pop() }}
        />
      </div>
    );
  }
  return <PortfolioGoalsBody portfolio={portfolio} />;
}

function PortfolioGoalsBody({ portfolio }: { portfolio: PortfolioItem }) {
  const goals = useAchievedGoals(portfolio);
  return (
    <div className="pb-x6">
      <AchievedGoalList goals={goals} pot={potForPortfolio(portfolio.id)} />
    </div>
  );
}

/**
 * 이룬 목표 목록 — 최근 것이 앞. 줄마다 그 목표로 된 식물 모습(2D, 정원과 같은 그림), 무엇이 됐는지·이룬 날,
 * 금액, 그때 적어 둔 이루면 하고 싶은 일.
 */
export function AchievedGoalList({ goals, pot }: { goals: AchievedGoal[]; pot: PotColor }) {
  if (goals.length === 0) return <EmptyLine>아직 이룬 목표가 없어요</EmptyLine>;
  return (
    <List>
      {goals.map((goal, index) => (
        <Fragment key={goal.key}>
          {index > 0 && <ListDivider />}
          <ListItem
            alignItems="center"
            prefix={
              <PlantAvatar
                stage={goal.stage}
                kind={goal.kind}
                pot={pot}
                ripe={goal.ripe}
                size={48}
              />
            }
            title={
              <>
                {goal.label}
                <span className="t4-regular text-fg-neutral-subtle ml-x2 tabular-nums">
                  {goal.day}
                </span>
              </>
            }
            detail={goal.wish ? `이루면 하고 싶었던 일: ${goal.wish}` : undefined}
            suffix={<span className="t5-bold tabular-nums">{numberToKorean(goal.amount)}</span>}
          />
        </Fragment>
      ))}
    </List>
  );
}
