"use client";

import { Fragment } from "react";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import type { PotColor } from "@mobile/features/garden/plant-3d/plant-options";
import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { List, ListDivider, ListItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";

/** 지금 향하는 목표 (목표가 있을 때만). */
export type CurrentGoal = Pick<AchievedGoal, "amount" | "stage" | "kind" | "ripe" | "wish">;

const AVATAR_SIZE = 48;

/**
 * 포트폴리오 상세 "목표" 탭 — 목표 목록. 맨 위에 진행 중인 목표, 그 아래 이룬 목표 전부(지난 수확 포함, 최근
 * 것이 앞). 줄마다 그 목표로 된(진행 중이면 지금) 식물 모습, 무엇이 됐는지·이룬 날, 금액, 그때 적어 둔 이루면
 * 하고 싶은 일. 지금 목표를 자세히 보고 고치는 곳은 "진행 상황" 탭이다.
 */
export function PortfolioGoalsTab({
  current,
  achieved,
  pot,
}: {
  current: CurrentGoal | null;
  achieved: AchievedGoal[];
  pot: PotColor;
}) {
  if (current === null && achieved.length === 0) {
    return <EmptyLine>아직 정한 목표가 없어요</EmptyLine>;
  }
  return (
    <List>
      {current && (
        <ListItem
          alignItems="center"
          prefix={<GoalPlant goal={current} pot={pot} />}
          title="진행 중"
          detail={current.wish ? `이루면 하고 싶은 일: ${current.wish}` : undefined}
          suffix={<GoalAmount amount={current.amount} />}
        />
      )}
      {achieved.map((goal, index) => (
        <Fragment key={goal.key}>
          {(current || index > 0) && <ListDivider />}
          <ListItem
            alignItems="center"
            prefix={<GoalPlant goal={goal} pot={pot} />}
            title={
              <>
                {goal.label}
                <span className="t4-regular text-fg-neutral-subtle ml-x2 tabular-nums">
                  {goal.day}
                </span>
              </>
            }
            detail={goal.wish ? `이루면 하고 싶었던 일: ${goal.wish}` : undefined}
            suffix={<GoalAmount amount={goal.amount} />}
          />
        </Fragment>
      ))}
    </List>
  );
}

function GoalPlant({ goal, pot }: { goal: CurrentGoal; pot: PotColor }) {
  return (
    <PlantAvatar
      stage={goal.stage}
      kind={goal.kind}
      pot={pot}
      ripe={goal.ripe}
      size={AVATAR_SIZE}
    />
  );
}

function GoalAmount({ amount }: { amount: number }) {
  return <span className="t5-bold tabular-nums">{numberToKorean(amount)}</span>;
}
