import { useMemo } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import {
  goalPeriod,
  pastGoals,
  type SeasonGoal,
} from "@mobile/features/portfolio/utils/goal-seasons";
import { useGoalSeasons } from "@mobile/features/portfolio/utils/use-goal-seasons";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { NotFound } from "./portfolio-goal-mobile";

/**
 * 지난 목표 목록 (`/portfolios/:id/goals`, 목표 탭의 "지난 목표 보기"). 지금 목표는 목표 탭이 보여주므로 끝낸
 * (수확·중지한) 목표만, 최근 것부터. 누르면 그 목표의 페이지(`/portfolios/:id/goals/:goal`)가 열린다.
 */
export function PastGoalsMobile({ id }: { id: string }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title={m.portfolios_detail_not_found_title()} />;
  return <PastGoalsBody portfolio={portfolio} />;
}

function PastGoalsBody({ portfolio }: { portfolio: PortfolioItem }) {
  const seasons = useGoalSeasons(portfolio);
  const goals = useMemo(() => pastGoals(seasons), [seasons]);
  const { push } = useFlow();
  return (
    <PastGoalList
      goals={goals}
      onOpenGoal={(goal) => push("PortfolioGoal", { id: portfolio.id, goal })}
    />
  );
}

/**
 * 목표 한 줄에 금액과 기간("2026.01.01 ~ 2026.06.03"), 중지한 목표면 "중지함". 소원·달성 기록은 목표 페이지에.
 */
export function PastGoalList({
  goals,
  onOpenGoal,
}: {
  goals: SeasonGoal[];
  /** 목표 페이지(`/portfolios/:id/goals/:goal`)를 연다. */
  onOpenGoal: (goalKey: string) => void;
}) {
  useCopyVersion();
  if (goals.length === 0) return <EmptyLine>{m.portfolios_past_goals_empty()}</EmptyLine>;
  return (
    <List>
      {goals.map((goal) => (
        <ListButtonItem
          key={goal.key}
          title={
            <span className="flex items-center gap-x1_5">
              <span className="t5-bold tabular-nums">{numberToKorean(goal.amount)}</span>
              {goal.status === "stopped" && (
                <Badge tone="neutral" variant="weak">
                  {m.portfolios_goal_stopped()}
                </Badge>
              )}
            </span>
          }
          detail={<span className="tabular-nums">{goalPeriod(goal)}</span>}
          suffix={<Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />}
          onClick={() => onOpenGoal(goal.key)}
        />
      ))}
    </List>
  );
}
