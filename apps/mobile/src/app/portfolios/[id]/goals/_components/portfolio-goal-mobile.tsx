import { useId, useMemo } from "react";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import type { PlantOptions } from "@mobile/features/garden/plant-3d/plant-options";
import { hashString, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalPeriod, type SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { useGoalSeasons } from "@mobile/features/portfolio/utils/use-goal-seasons";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/** 목표 하나 (`/portfolios/:id/goals/:goal`, 지난 목표 목록에서 누르면). */
export function PortfolioGoalMobile({ id, goalKey }: { id: string; goalKey: string }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title={m.portfolios_detail_not_found_title()} />;
  return <PortfolioGoalBody portfolio={portfolio} goalKey={goalKey} />;
}

function PortfolioGoalBody({ portfolio, goalKey }: { portfolio: PortfolioItem; goalKey: string }) {
  const goal = useGoalSeasons(portfolio).find((g) => g.key === goalKey);
  if (!goal) return <NotFound title={m.portfolios_goal_not_found_title()} />;
  return <GoalDetail goal={goal} portfolioId={portfolio.id} />;
}

/** 포트폴리오·목표가 없을 때 (지운 뒤 주소로 들어오면). */
export function NotFound({ title }: { title: string }) {
  useCopyVersion();
  const { pop } = useFlow();
  return (
    // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없다 (포트폴리오 상세와 같다)
    <div className="flex min-h-[60dvh] flex-col">
      <ResultSection
        title={title}
        description={m.common_not_found_description()}
        primaryActionProps={{ children: m.common_go_back(), onClick: () => pop() }}
      />
    </div>
  );
}

/**
 * 목표 하나 — 지금(지난 목표는 수확·중지할 때) 모습의 3D 식물(정원과 같은 그림, 같은 화분), 목표 금액, 기간,
 * (중지했으면 "중지함"), 이루면 하고 싶(었던) 일, 그리고 달성 기록(이룬 단계마다 이룬 날·금액, 최근 것부터).
 */
export function GoalDetail({ goal, portfolioId }: { goal: SeasonGoal; portfolioId: string }) {
  useCopyVersion();
  const recordsId = useId();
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
  const ended = goal.status === "harvested" || goal.status === "stopped";
  const wishTitle = ended ? m.portfolios_goal_wish_past() : m.portfolios_goal_wish();
  return (
    <div className="pb-x6">
      <div className="px-x4 pt-x4 pb-x2">
        <Plant3DView id={`${portfolioId}-${goal.key}`} options={options} />
        <p className="t7-bold pt-x3 tabular-nums">{numberToKorean(goal.amount)}</p>
        <p className="t4-regular text-fg-neutral-subtle tabular-nums">{goalPeriod(goal)}</p>
        {goal.status === "stopped" && (
          <div className="pt-x2">
            <Badge tone="neutral" variant="weak">
              {m.portfolios_goal_stopped()}
            </Badge>
          </div>
        )}
      </div>
      <List>
        {/* 소원은 길 수 있어(최대 100자) 옆 칸이 아니라 제목 아래(detail)에 — SEED List 가이드. */}
        <ListItem title={wishTitle} detail={goal.wish || m.portfolios_goal_wish_none()} />
      </List>
      <section aria-labelledby={recordsId} className="pt-x3">
        <ListHeader id={recordsId} variant="boldSolid">
          {m.portfolios_goal_records()}
        </ListHeader>
        {goal.steps.length === 0 ? (
          <EmptyLine>{m.portfolios_goal_records_empty()}</EmptyLine>
        ) : (
          <List>
            {/* 최근에 이룬 것부터 (날짜 내림차순). */}
            {[...goal.steps].reverse().map((step) => (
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
