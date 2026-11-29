"use client";

import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { goalPeriod, type SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/**
 * 포트폴리오 상세 "목표" 탭 — 목표 목록. 목표 하나는 수확 주기 하나(새싹 ~ 열매 수확)이고 금액은 그 최종
 * 목표다. 맨 위가 지금 목표, 그 아래 지난 목표가 최근 것부터. 줄마다 금액과 기간("2026.09.01 ~ 진행 중"),
 * 누르면 그 목표의 페이지(3D 식물·하고 싶은 일·달성 기록)가 열린다.
 */
export function PortfolioGoalsTab({
  goals,
  onOpenGoal,
}: {
  goals: SeasonGoal[];
  /** 목표 페이지(`/portfolios/:id/goals/:goal`)를 연다. */
  onOpenGoal: (goalKey: string) => void;
}) {
  useCopyVersion();
  if (goals.length === 0) return <EmptyLine>{m.portfolios_goals_empty()}</EmptyLine>;
  return (
    <List>
      {goals.map((goal) => (
        <ListButtonItem
          key={goal.key}
          title={<span className="t5-bold tabular-nums">{numberToKorean(goal.amount)}</span>}
          detail={<span className="tabular-nums">{goalPeriod(goal)}</span>}
          suffix={<Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />}
          onClick={() => onOpenGoal(goal.key)}
        />
      ))}
    </List>
  );
}
