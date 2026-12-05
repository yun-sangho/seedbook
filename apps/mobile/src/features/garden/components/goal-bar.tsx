import type { PlantStage } from "@mobile/features/portfolio/types/types";
import type { SeasonGoalState } from "@mobile/features/portfolio/utils/plant-season";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";

interface GoalBarInput {
  stage: PlantStage;
  goalState: SeasonGoalState;
  /** 최종 목표 대비 % (목표가 없으면 null). */
  goalPercent: number | null;
  /** 시듦 (비중 이탈 기간). 있으면 경고색. 비(시장 하락)는 막대에 나오지 않는다 — 식물 상태 문구가 말한다. */
  wilt: number;
}

/** 막대 색 — 기본 브랜드, 시들면 경고(비중을 맞추면 회복). */
export type GoalBarTone = "brand" | "warning";

const TONE_CLASS: Record<GoalBarTone, string> = {
  brand: "bg-bg-brand-solid",
  warning: "bg-bg-warning-solid",
};

/**
 * 목표 도달 막대: 채울 비율(%, 막대 없으면 null), 옆 문구, 색. 목표를 향해 자라는 중이면 막대만, 목표가
 * 없는 씨앗(빈 화분)은 아무것도 없다 (단계 자리가 "아직 설정된 목표가 없어요" 라고 한 줄로 말한다), 방금
 * 달성했거나 목표를 이뤘으면(금꽃) 꽉 찬 막대 + 문구. (정원 목록과 같은 규칙)
 */
export function goalBarState({ stage, goalState, goalPercent, wilt }: GoalBarInput): {
  percent: number | null;
  label: string | null;
  tone: GoalBarTone;
} {
  // 이룬 목표(금꽃)는 시듦과 상관없이 그대로 보인다.
  if (goalState === "ripe")
    return { percent: 100, label: m.portfolios_plant_bar_ripe(), tone: "brand" };
  // 비(시장 하락)는 식물의 날씨일 뿐이라 막대 색을 바꾸지 않는다.
  const tone: GoalBarTone = wilt > 0 ? "warning" : "brand";
  switch (goalState) {
    case "needs-goal":
      return stage === 0
        ? { percent: null, label: null, tone }
        : { percent: 100, label: m.portfolios_plant_bar_goal_reached(), tone };
    case "blocked-by-drift":
      return {
        percent: goalPercent ?? 100,
        label: m.portfolios_plant_bar_blocked_by_drift(),
        tone,
      };
    case "set":
      return { percent: goalPercent ?? 0, label: null, tone };
  }
}

/**
 * 식물의 목표 도달 막대 (정원 목록의 막대와 같은 모양). `marks` 는 단계 눈금 (막대의 %, `stageMarkPercents`) — 그
 * 자리에서 막대를 끊어 어디까지 채우면 다음 단계인지 보인다.
 */
export function GoalBar({
  ariaLabel,
  className,
  marks = [],
  ...input
}: GoalBarInput & { ariaLabel: string; className?: string; marks?: readonly number[] }) {
  useCopyVersion();
  const { percent, label, tone } = goalBarState(input);
  if (percent === null) return null;
  return (
    <span className={`flex items-center gap-x2 ${className ?? ""}`}>
      {/* seed-ignore: SEED 에 선형 진행 막대가 없다 (ProgressCircle 은 원형 로딩 표시) — 토큰만 쓴 막대에 progressbar 역할을 단다 */}
      <span
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="bg-bg-neutral-weak relative block h-x1_5 min-w-0 flex-1 overflow-hidden rounded-full"
      >
        <span
          className={`block h-full rounded-full ${TONE_CLASS[tone]}`}
          style={{ width: `${percent}%` }}
        />
        {/* 단계 눈금: 바탕색 틈으로 막대를 끊는다 (채운 곳·빈 곳 모두). */}
        {marks.map((mark) => (
          <span
            key={mark}
            data-testid="goal-bar-mark"
            className="bg-bg-layer-default absolute inset-y-0 block w-x0_5 -translate-x-1/2"
            style={{ left: `${mark}%` }}
          />
        ))}
      </span>
      {label && (
        <span className="t2-medium text-fg-neutral-subtle shrink-0 tabular-nums">{label}</span>
      )}
    </span>
  );
}
