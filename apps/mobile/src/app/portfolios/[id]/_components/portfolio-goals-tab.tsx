"use client";

import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";

/** 지금 향하는 목표 (목표가 있을 때만). */
export type CurrentGoal = Pick<AchievedGoal, "amount" | "stage" | "kind" | "ripe" | "wish">;

/**
 * 포트폴리오 상세 "목표" 탭 — 목표 목록. 맨 위에 진행 중인 목표, 그 아래 이룬 목표 전부(지난 수확 포함, 최근
 * 것이 앞), 한 줄씩(무엇이 됐는지·이룬 날·금액). 이룬 목표를 누르면 그 목표의 페이지(그때 모습의 3D 식물·
 * 그때 하고 싶었던 일)가 열린다. 진행 중인 목표는 "진행 상황" 탭에서 자세히 본다.
 */
export function PortfolioGoalsTab({
  current,
  achieved,
  onOpenGoal,
}: {
  current: CurrentGoal | null;
  achieved: AchievedGoal[];
  /** 이룬 목표 페이지(`/portfolios/:id/goals/:goal`)를 연다. */
  onOpenGoal: (goalKey: string) => void;
}) {
  if (current === null && achieved.length === 0) {
    return <EmptyLine>아직 정한 목표가 없어요</EmptyLine>;
  }
  return (
    <List>
      {current && <ListItem title="진행 중" suffix={<GoalAmount amount={current.amount} />} />}
      {achieved.map((goal) => (
        <ListButtonItem
          key={goal.key}
          title={
            <>
              {goal.label}
              <span className="t4-regular text-fg-neutral-subtle ml-x2 tabular-nums">
                {goal.day}
              </span>
            </>
          }
          suffix={
            <span className="flex items-center gap-x1">
              <GoalAmount amount={goal.amount} />
              <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />
            </span>
          }
          onClick={() => onOpenGoal(goal.key)}
        />
      ))}
    </List>
  );
}

function GoalAmount({ amount }: { amount: number }) {
  return <span className="t5-bold tabular-nums">{numberToKorean(amount)}</span>;
}
