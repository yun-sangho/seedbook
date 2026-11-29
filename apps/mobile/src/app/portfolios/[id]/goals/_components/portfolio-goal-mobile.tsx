"use client";

import { useId, useMemo } from "react";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import type { PlantOptions } from "@mobile/features/garden/plant-3d/plant-options";
import { hashString, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalPeriod, type SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { useGoalSeasons } from "@mobile/features/portfolio/utils/use-goal-seasons";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean } from "@mobile/utils/number-format";
import { useFlow } from "@stackflow/react";

/** 목표 하나 (`/portfolios/:id/goals/:goal`, 목표 탭에서 누르면 — 지금 목표는 `current`). */
export function PortfolioGoalMobile({ id, goalKey }: { id: string; goalKey: string }) {
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title="포트폴리오를 찾을 수 없어요" />;
  return <PortfolioGoalBody portfolio={portfolio} goalKey={goalKey} />;
}

function PortfolioGoalBody({ portfolio, goalKey }: { portfolio: PortfolioItem; goalKey: string }) {
  const goal = useGoalSeasons(portfolio).find((g) => g.key === goalKey);
  if (!goal) return <NotFound title="목표를 찾을 수 없어요" />;
  return <GoalDetail goal={goal} portfolioId={portfolio.id} />;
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
 * 목표 하나 — 지금(지난 목표는 수확할 때) 모습의 3D 식물(정원과 같은 그림, 같은 화분), 목표 금액, 기간,
 * 이루면 하고 싶(었던) 일, 그리고 진행 과정(이룬 단계마다 이룬 날·금액).
 */
export function GoalDetail({ goal, portfolioId }: { goal: SeasonGoal; portfolioId: string }) {
  const progressId = useId();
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
  const wishTitle = goal.status === "harvested" ? "이루면 하고 싶었던 일" : "이루면 하고 싶은 일";
  return (
    <div className="pb-x6">
      <div className="px-x4 pt-x4 pb-x2">
        <Plant3DView id={`${portfolioId}-${goal.key}`} options={options} />
        <p className="t7-bold pt-x3 tabular-nums">{numberToKorean(goal.amount)}</p>
        <p className="t4-regular text-fg-neutral-subtle tabular-nums">{goalPeriod(goal)}</p>
      </div>
      <List>
        <ListItem
          title={wishTitle}
          suffix={
            goal.wish ? (
              <span>{goal.wish}</span>
            ) : (
              <span className="text-fg-neutral-subtle">적지 않았어요</span>
            )
          }
        />
      </List>
      <section aria-labelledby={progressId} className="pt-x3">
        <ListHeader id={progressId} variant="boldSolid">
          진행 과정
        </ListHeader>
        {goal.steps.length === 0 ? (
          <EmptyLine>아직 이룬 단계가 없어요</EmptyLine>
        ) : (
          <List>
            {goal.steps.map((step) => (
              <ListItem
                key={`${step.label}-${step.day}`}
                title={
                  <>
                    {step.label}
                    <span className="t4-regular text-fg-neutral-subtle ml-x2 tabular-nums">
                      {step.day}
                    </span>
                  </>
                }
                suffix={<span className="t5-bold tabular-nums">{numberToKorean(step.amount)}</span>}
              />
            ))}
          </List>
        )}
      </section>
    </div>
  );
}
