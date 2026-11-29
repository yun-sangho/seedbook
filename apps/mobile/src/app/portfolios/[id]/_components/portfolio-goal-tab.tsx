"use client";

import { type ReactNode, useId } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { GoalBar } from "@mobile/features/garden/components/goal-bar";
import { plantConditionLabel, plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import type { PlantRowAction } from "./portfolio-plant-card";

const chevron = <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />;

/**
 * 목표 상태별로 식물 아래에 둘 버튼. 목표를 향해 자라는 중이면 없다 (목표 금액 행에서 고친다). 금액은
 * 닿았는데 기준을 벗어나 자라지 못하면 막대가 "비중을 맞추면 자라요" 라고 말하고, 리밸런싱으로 가는 길은
 * 탭 위 기준 묶음의 안내가 연다.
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
    <section aria-labelledby={titleId} className="pt-x3">
      <ListHeader id={titleId} variant="boldSolid">
        {title}
      </ListHeader>
      {children}
    </section>
  );
}

/**
 * 포트폴리오 상세 "목표" 탭 — 씨드북은 목표를 정하고 이뤄 가는 앱이라 목표를 두 묶음(List Header)으로 보여준다:
 * - 지금 목표: 식물 이름·단계·상태와 목표 도달 막대, 목표 상태에 맞는 버튼, 목표 금액(누르면 고치기)·다음
 *   단계까지 남은 금액·이루면 하고 싶은 일(누르면 고치기·이력). 열매가 열렸으면 수확만.
 * - 이룬 목표: 지금까지 이룬 목표(지난 수확 주기 포함), 최근 것이 앞 — 금액·이룬 날·그 목표로 무엇이 됐는지.
 * 포트폴리오 기준은 탭 위(`PortfolioRuleSection`)에 있다.
 */
export function PortfolioGoalTab({
  plant,
  achieved,
  onPlantAction,
}: {
  plant: PortfolioPlantView;
  achieved: AchievedGoal[];
  onPlantAction: (action: PlantRowAction) => void;
}) {
  return (
    <div className="pb-x4">
      <GoalSection title="지금 목표">
        <PlantSummary plant={plant} onAction={onPlantAction} />
        {!plant.ripe && <PlantGoalList plant={plant} onAction={onPlantAction} />}
      </GoalSection>
      <GoalSection title="이룬 목표">
        {achieved.length === 0 ? (
          <EmptyLine>아직 이룬 목표가 없어요</EmptyLine>
        ) : (
          <List>
            {achieved.map((goal) => (
              <ListItem
                key={goal.key}
                title={
                  <>
                    {goal.label}
                    <span className="t4-regular text-fg-neutral-subtle ml-x2 tabular-nums">
                      {goal.day}
                    </span>
                  </>
                }
                suffix={<span className="t5-bold tabular-nums">{numberToKorean(goal.amount)}</span>}
              />
            ))}
          </List>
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
  const showPercent = plant.goalState === "set" && plant.goalPercent !== null;
  return (
    <div className="px-x4 pt-x1 pb-x3">
      <div className="flex items-baseline justify-between gap-x2">
        <p className="t5-bold min-w-0 truncate">{title}</p>
        {showPercent && <p className="t5-bold shrink-0 tabular-nums">{plant.goalPercent}%</p>}
      </div>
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
          className="mt-x2"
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
              <span className="t5-bold tabular-nums">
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
        suffix={
          <span className="flex min-w-0 items-center gap-x1">
            <span
              className={cn(
                "t5-regular max-w-[11rem] truncate",
                !plant.wish && "text-fg-neutral-subtle"
              )}
            >
              {plant.wish || "아직 적지 않았어요"}
            </span>
            {chevron}
          </span>
        }
        onClick={() => onAction("wish")}
      />
    </List>
  );
}
