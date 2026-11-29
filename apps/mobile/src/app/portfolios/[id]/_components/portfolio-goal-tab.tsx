"use client";

import { type ReactNode, useId } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { GoalBar } from "@mobile/features/garden/components/goal-bar";
import { plantConditionLabel, plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describeDriftRuleShort } from "@mobile/features/portfolio/utils/drift-percent";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { ActionableCallout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import type { PlantRowAction } from "./portfolio-plant-card";

const chevron = <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />;

/**
 * 목표 상태별로 식물 아래에 둘 버튼. 목표를 향해 자라는 중이면 없다 (목표 금액 행에서 고친다). 금액은
 * 닿았는데 기준을 벗어나 자라지 못하면 막대가 "비중을 맞추면 자라요" 라고 말하고, 리밸런싱으로 가는 길은
 * 기준 묶음의 안내가 연다.
 */
function plantButton(plant: PortfolioPlantView): { label: string; action: PlantRowAction } | null {
  switch (plant.goalState) {
    case "needs-goal":
      // 목표가 없는 씨앗은 아직 심지 않은 것 — 종류·이름·목표·소원을 함께 정한다.
      return plant.stage === 0
        ? { label: "씨앗 심기", action: "season" }
        : { label: "목표 정하기", action: "goal" };
    case "needs-fruit-goal":
      return { label: "열매 목표 정하기", action: "goal" };
    case "ripe":
      return { label: "수확하기", action: "harvest" };
    case "set":
    case "blocked-by-drift":
      return null;
  }
}

/** SEED List 가이드의 "List Header 로 묶어서 사용하기" — 제목 + 그 묶음의 내용. */
function GoalSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="pt-x4">
      <ListHeader id={titleId} variant="boldSolid">
        {title}
      </ListHeader>
      {children}
    </section>
  );
}

/**
 * 포트폴리오 상세 "목표" 탭. 두 묶음(List Header):
 * - 식물: 이름·단계·상태와 목표 도달 막대, 목표 상태에 맞는 버튼, 목표 금액(누르면 고치기)·다음 단계까지
 *   남은 금액·이루면 하고 싶은 일(누르면 고치기·이력). 열매가 열렸으면 수확만.
 * - 포트폴리오 기준: 기준(누르면 고치기) + 연결 계좌의 기준 안/기준 벗어남. 벗어난 계좌가 있으면 몇 개인지
 *   알리는 안내를 누르면 리밸런싱으로 간다.
 */
export function PortfolioGoalTab({
  plant,
  portfolio,
  driftSummary,
  linkedCount,
  onPlantAction,
  onEditDrift,
  onRebalance,
}: {
  plant: PortfolioPlantView;
  portfolio: Pick<PortfolioItem, "driftMode" | "driftThresholdPercent">;
  driftSummary: PortfolioDriftSummary;
  linkedCount: number;
  onPlantAction: (action: PlantRowAction) => void;
  onEditDrift: () => void;
  onRebalance: () => void;
}) {
  const breached = linkedCount > 0 && driftSummary.breachedCount > 0;
  return (
    <div className="pb-x4">
      <GoalSection title="식물">
        <PlantSummary plant={plant} onAction={onPlantAction} />
        {!plant.ripe && <PlantGoalList plant={plant} onAction={onPlantAction} />}
      </GoalSection>

      <GoalSection title="포트폴리오 기준">
        <List>
          <ListButtonItem
            title="기준"
            detail={describeDriftRuleShort(portfolio)}
            suffix={
              <span className="flex items-center gap-x2">
                {linkedCount > 0 && <DriftStatusBadge summary={driftSummary} />}
                {chevron}
              </span>
            }
            onClick={onEditDrift}
          />
        </List>
        {breached && (
          <div className="px-x4 pt-x1">
            <ActionableCallout
              tone="warning"
              description={`계좌 ${linkedCount}개 중 ${driftSummary.breachedCount}개가 기준을 벗어났어요`}
              onClick={onRebalance}
            />
          </div>
        )}
      </GoalSection>
    </div>
  );
}

/** 식물 이름·단계·상태(시듦·비)와 목표 도달 막대, 필요한 버튼. */
function PlantSummary({
  plant,
  onAction,
}: {
  plant: PortfolioPlantView;
  onAction: (action: PlantRowAction) => void;
}) {
  const condition = plantConditionLabel(plant);
  const button = plantButton(plant);
  const title = plant.ripe
    ? "열매가 열렸어요"
    : `${plant.plantName ? `${plant.plantName} · ` : ""}${plantStageLabel(plant.kind, plant.stage, plant.empty)}`;
  return (
    <div className="px-x4 pt-x2 pb-x3">
      <p className="t6-bold">{title}</p>
      {condition && (
        <p
          className={cn(
            "t4-regular mt-[2px]",
            plant.wilt > 0 ? "text-fg-warning" : "text-fg-neutral-subtle"
          )}
        >
          {condition}
        </p>
      )}
      {!plant.ripe && (
        <GoalBar
          className="mt-x3"
          stage={plant.stage}
          goalState={plant.goalState}
          goalPercent={plant.goalPercent}
          wilt={plant.wilt}
          rain={plant.rain}
          ariaLabel="식물 목표 도달"
        />
      )}
      {button && (
        <ActionButton
          className="mt-x3 w-full"
          variant="neutralWeak"
          size="medium"
          onClick={() => onAction(button.action)}
        >
          {button.label}
        </ActionButton>
      )}
    </div>
  );
}

/**
 * 목표 금액(이번 수확까지의 최종 목표, 누르면 고치기)과 다음 단계까지 남은 금액(다음 단계가 마지막이면
 * "목표까지", 금액은 닿았는데 기준을 벗어나 자라지 못하면 "닿았어요"), 이루면 하고 싶은 일. 빈 화분은
 * 씨앗 심기에서 소원을 적으므로 아무것도 없다.
 */
function PlantGoalList({
  plant,
  onAction,
}: {
  plant: PortfolioPlantView;
  onAction: (action: PlantRowAction) => void;
}) {
  if (plant.empty) return null;
  const { goalAmount, finalGoalAmount, remainingToNextStage } = plant;
  const hasGoal = goalAmount !== null && finalGoalAmount !== null && remainingToNextStage !== null;
  return (
    <List>
      {hasGoal && (
        <>
          <ListButtonItem
            title="목표 금액"
            suffix={
              <span className="flex items-center gap-x1">
                <span className="t5-bold tabular-nums">{numberToKorean(finalGoalAmount)}</span>
                {chevron}
              </span>
            }
            onClick={() => onAction("goal")}
          />
          <ListItem
            title={
              goalAmount < finalGoalAmount
                ? `다음 단계 ${numberToKorean(goalAmount)}까지`
                : "목표까지"
            }
            suffix={
              <span className="t5-regular text-fg-neutral-muted tabular-nums">
                {remainingToNextStage > 0
                  ? `${numberToKorean(remainingToNextStage) || "1만원 미만"} 남음`
                  : "닿았어요"}
              </span>
            }
          />
        </>
      )}
      <ListButtonItem
        title="이루면 하고 싶은 일"
        detail={plant.wish || "아직 적지 않았어요"}
        suffix={chevron}
        onClick={() => onAction("wish")}
      />
    </List>
  );
}

/** 연결 계좌의 벗어남 상태를 짧은 배지로. 판단할 수 있는 계좌가 없으면 표시하지 않는다. */
function DriftStatusBadge({ summary }: { summary: PortfolioDriftSummary }) {
  if (summary.breachedCount > 0) {
    return (
      <Badge tone="warning" variant="weak">
        기준 벗어남
      </Badge>
    );
  }
  if (summary.okCount > 0) {
    return (
      <Badge tone="positive" variant="weak">
        기준 안
      </Badge>
    );
  }
  return null;
}
