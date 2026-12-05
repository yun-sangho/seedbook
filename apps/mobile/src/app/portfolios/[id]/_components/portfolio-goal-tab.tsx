import { useState } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { GoalBar } from "@mobile/features/garden/components/goal-bar";
import { plantConditionLabel, plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import {
  GOAL_INCREASE_UNIT,
  type GoalIncreaseValue,
} from "@mobile/features/portfolio/utils/goal-presets";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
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
      // 목표가 없는 씨앗은 아직 심지 않은 것 — 종류·목표·소원을 함께 정한다 (버튼 이름은 하는 일 그대로).
      return {
        label: m.portfolios_detail_plant_action_set_goal(),
        action: plant.stage === 0 ? "season" : "goal",
      };
    case "needs-fruit-goal":
      return { label: m.portfolios_detail_plant_action_set_fruit_goal(), action: "goal" };
    case "ripe":
      return { label: m.portfolios_detail_plant_action_harvest(), action: "harvest" };
    case "set":
    case "blocked-by-drift":
      return null;
  }
}

/**
 * 포트폴리오 상세 "목표" 탭 (첫 탭) — 지금 목표를 늘 보여준다 (탭 이름이 곧 제목이라 머리글은 두지 않는다): 식물
 * 이름·단계·상태·진행률과 목표 도달 막대(바로 아래 남은 금액), 목표 상태에 맞는 버튼, 목표 금액(누르면 고치기)·
 * 이루면 하고 싶은 일(누르면 고치기·이력)·목표 중지(묻고 나서). 열매가 열렸으면 수확만. 끝낸 목표가 있으면 맨 아래 "지난 목표 보기"
 * 가 지난 목표 목록(`/portfolios/:id/goals`)을 연다. 3D 식물은 맨 위 2D 식물을 누르면 펼쳐지고
 * (`PortfolioSummaryHeader`), 포트폴리오 기준은 탭 위(`PortfolioRuleSection`)에 있다.
 */
export function PortfolioGoalTab({
  plant,
  increase,
  onPlantAction,
  hasPastGoals,
  onOpenPastGoals,
  onStopGoal,
}: {
  plant: PortfolioPlantView;
  /** 지금 목표를 정한 방식과 적은 값 (`storedGoalIncrease`). 모르면 null — 식물 단계 이름을 보인다. */
  increase: GoalIncreaseValue | null;
  onPlantAction: (action: PlantRowAction) => void;
  /** 끝낸(수확·중지) 목표가 있는지 — 없으면 "지난 목표 보기" 를 숨긴다. */
  hasPastGoals: boolean;
  onOpenPastGoals: () => void;
  /** 진행 중 목표를 중지한다 (확인 다이얼로그를 지난 뒤). */
  onStopGoal: () => void;
}) {
  useCopyVersion();
  return (
    <div className="pb-x4">
      <PlantSummary plant={plant} increase={increase} onAction={onPlantAction} />
      {!plant.ripe && (
        <PlantGoalList plant={plant} onAction={onPlantAction} onStopGoal={onStopGoal} />
      )}
      {hasPastGoals && (
        <List>
          <ListButtonItem
            title={m.portfolios_detail_past_goals()}
            suffix={chevron}
            onClick={onOpenPastGoals}
          />
        </List>
      )}
    </div>
  );
}

/** 식물 이름·단계·상태(시듦·비)와 목표 도달 막대, 필요한 버튼. 목표를 이뤘으면 하고 싶은 일을 권하는 한 줄. */
function PlantSummary({
  plant,
  increase,
  onAction,
}: {
  plant: PortfolioPlantView;
  increase: GoalIncreaseValue | null;
  onAction: (action: PlantRowAction) => void;
}) {
  const condition = plantConditionLabel(plant);
  const button = plantButton(plant);
  const title = plant.ripe
    ? m.portfolios_detail_plant_ripe()
    : increase && !plant.empty
      ? increaseLabel(increase)
      : plantStageLabel(plant.kind, plant.stage, plant.empty);
  const showPercent = plant.goalState === "set" && plant.goalPercent !== null;
  const remaining = remainingText(plant);
  return (
    <div className="px-x4 pt-x1 pb-x3">
      <div className="flex items-baseline justify-between gap-x2">
        <p className="t5-bold min-w-0 truncate">{title}</p>
        {showPercent && <p className="t5-bold shrink-0 tabular-nums">{plant.goalPercent}%</p>}
      </div>
      {condition && (
        <p
          className={cn(
            "t4-regular mt-x0_5",
            plant.wilt > 0 ? "text-fg-warning" : "text-fg-neutral-subtle"
          )}
        >
          {condition}
        </p>
      )}
      {plant.ripe && plant.wish && (
        // 목표를 이뤘으면 적어 둔 하고 싶은 일을 해 보라고 권한다 (적지 않았으면 말하지 않는다).
        <p className="t4-regular text-fg-neutral-muted mt-x1">
          {m.portfolios_detail_plant_ripe_wish({ wish: plant.wish })}
        </p>
      )}
      {!plant.ripe && !plant.empty && (
        // 막대와 남은 금액은 한 묶음 — 남은 금액이 막대가 보여주는 진행을 말로 푼다.
        <div className="mt-x2">
          <GoalBar
            stage={plant.stage}
            goalState={plant.goalState}
            goalPercent={plant.goalPercent}
            wilt={plant.wilt}
            rain={plant.rain}
            ariaLabel={m.portfolios_detail_plant_goal_bar_label()}
          />
          {remaining && (
            <p className="t4-regular text-fg-neutral-muted mt-x2 tabular-nums">{remaining}</p>
          )}
        </div>
      )}
      {button && (
        // 버튼이 보이면 그 상태에서 할 일이 이것뿐이라 강조한다. 간격은 감싼 칸에 둔다 — SEED 레시피 CSS 가
        // 버튼에 단 margin 유틸리티를 덮어쓴다.
        <div className="pt-x4">
          <ActionButton
            className="w-full"
            variant="neutralSolid"
            size="medium"
            onClick={() => onAction(button.action)}
          >
            {button.label}
          </ActionButton>
        </div>
      )}
    </div>
  );
}

/** 목표를 정한 방식대로 — "+10% 더 모으기"·"+100만원 더 모으기". */
function increaseLabel(increase: GoalIncreaseValue): string {
  return increase.mode === "percent"
    ? m.portfolios_detail_plant_increase_percent({
        percent: increase.value.toLocaleString("ko-KR", { maximumFractionDigits: 2 }),
      })
    : m.portfolios_detail_plant_increase_amount({
        amount: numberToKorean(increase.value * GOAL_INCREASE_UNIT),
      });
}

/**
 * 막대 아래 남은 금액 — "다음 단계 1,050만원까지 84만원 남았어요" (다음 단계가 마지막이면 "목표까지"). 목표가 없거나
 * 금액은 닿았는데 기준을 벗어나 자라지 못하면 없다 (막대가 "비중을 맞추면 자라요" 라고 말한다).
 */
function remainingText(plant: PortfolioPlantView): string | null {
  const { goalAmount, finalGoalAmount, remainingToNextStage } = plant;
  if (goalAmount === null || finalGoalAmount === null || remainingToNextStage === null) return null;
  if (remainingToNextStage <= 0) return null;
  const to =
    goalAmount < finalGoalAmount
      ? m.portfolios_detail_plant_to_next_stage({ amount: numberToKorean(goalAmount) })
      : m.portfolios_detail_plant_to_goal();
  return m.portfolios_detail_plant_remaining({
    target: to,
    amount:
      numberToKorean(remainingToNextStage) || m.portfolios_detail_plant_remaining_under_unit(),
  });
}

/**
 * 목표 금액(이번 수확까지의 최종 목표, 누르면 고치기)과 이루면 하고 싶은 일(누르면 고치기·이력), 목표 중지.
 * 빈 화분은 씨앗 심기에서 목표·소원을 정하므로 아무것도 없다.
 */
function PlantGoalList({
  plant,
  onAction,
  onStopGoal,
}: {
  plant: PortfolioPlantView;
  onAction: (action: PlantRowAction) => void;
  onStopGoal: () => void;
}) {
  const [confirmingStop, setConfirmingStop] = useState(false);
  if (plant.empty) return null;
  const { finalGoalAmount } = plant;
  return (
    <>
      <List>
        {finalGoalAmount !== null && (
          <ListButtonItem
            title={m.portfolios_goal_amount()}
            suffix={
              <span className="flex items-center gap-x1">
                <span className="t5-bold tabular-nums">{numberToKorean(finalGoalAmount)}</span>
                {chevron}
              </span>
            }
            onClick={() => onAction("goal")}
          />
        )}
        <ListButtonItem
          title={m.portfolios_goal_wish()}
          suffix={
            <span className="flex min-w-0 items-center gap-x1">
              <span
                className={cn(
                  "t5-regular min-w-0 truncate",
                  !plant.wish && "text-fg-neutral-subtle"
                )}
              >
                {plant.wish || m.portfolios_goal_wish_empty()}
              </span>
              {chevron}
            </span>
          }
          onClick={() => onAction("wish")}
        />
        <ListButtonItem
          title={m.portfolios_detail_stop_goal()}
          onClick={() => setConfirmingStop(true)}
        />
      </List>
      <StopGoalDialog
        open={confirmingStop}
        onOpenChange={setConfirmingStop}
        onConfirm={() => {
          setConfirmingStop(false);
          onStopGoal();
        }}
      />
    </>
  );
}

/** 목표 중지를 한 번 더 묻는다 — 되돌릴 수 없다 (목표는 지난 목표에 남고 식물은 빈 화분이 된다). */
function StopGoalDialog({
  open,
  onOpenChange,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <AlertDialogRoot open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.portfolios_detail_stop_goal_confirm_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.portfolios_detail_stop_goal_confirm_description()}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <div className="flex w-full gap-x2">
            <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
              {m.common_cancel()}
            </AlertDialogAction>
            <ActionButton variant="criticalSolid" size="large" flexGrow onClick={onConfirm}>
              {m.portfolios_detail_stop_goal_confirm()}
            </ActionButton>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}
