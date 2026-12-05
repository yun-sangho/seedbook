import { cn } from "@mobile/lib/utils";

/** 진행 칸 하나의 상태 — 끝냄(채움)·일부 끝냄(옅게 채움)·아직(빈 칸). */
export type StepProgressState = "done" | "partial" | "pending";

export interface StepProgressItem {
  key: string;
  /** 스크린리더 이름 (예: "2번째 거래 삼성전자 사기"). */
  label: string;
  state: StepProgressState;
  /** 누를 수 없는 칸 (아직 갈 수 없는 단계). */
  disabled?: boolean;
}

/**
 * 단계 흐름의 진행 칸 — 단계마다 한 칸, 지금 단계는 두껍게, 끝낸 단계는 채운다. 누르면 그 단계로.
 * 리밸런싱 진행(매매 하나씩)과 목표 정하기(식물 → 목표 금액 → 하고 싶은 일)가 같이 쓴다.
 */
export function StepProgress({
  steps,
  currentIndex,
  onSelect,
  ariaLabel,
}: {
  steps: StepProgressItem[];
  /** 지금 단계 (없으면 -1 — 다 끝냈을 때). */
  currentIndex: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
}) {
  const doneCount = steps.filter((s) => s.state === "done").length;
  return (
    <div
      // seed-ignore: SEED 에 단계 표시(스텝 인디케이터)가 없다 — ProgressCircle 은 원형 로딩, Slider 는 값 입력이라 단계마다 한 칸·누르면 그 단계로 가는 진행 칸이 안 된다. 토큰만 써서 만든다
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={steps.length}
      aria-valuenow={doneCount}
      className="flex flex-1 items-center gap-x1"
    >
      {steps.map((step, i) => {
        const isCurrent = i === currentIndex;
        return (
          // seed-ignore: 진행 칸 하나 — 칸 모양(채움·옅음·두께)이 단계 상태라 ActionButton 의 모양으로는 나타낼 수 없다
          <button
            key={step.key}
            type="button"
            aria-label={step.label}
            aria-current={isCurrent ? "step" : undefined}
            disabled={step.disabled}
            onClick={() => onSelect(i)}
            // 누르기 쉽게 칸보다 넓은 영역을 준다.
            className="flex h-x6 flex-1 items-center"
          >
            <span
              className={cn(
                "block w-full rounded-full transition-[height]",
                // seed-ignore: 지금 단계가 아닌 칸의 3px 두께 — SEED 크기 토큰은 2px(x0_5) 다음이 4px(x1) 라 같은 두께가 없다
                isCurrent ? "h-x1_5" : "h-[3px]",
                step.state === "done" && "bg-bg-brand-solid",
                step.state === "partial" && "bg-bg-brand-solid opacity-40",
                step.state === "pending" &&
                  (isCurrent ? "bg-bg-neutral-weak-pressed" : "bg-bg-neutral-weak")
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
