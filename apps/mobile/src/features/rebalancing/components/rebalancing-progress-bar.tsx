/** 할 일 진행 막대 + "완료/전체" 숫자. */
export function RebalancingProgressBar({ done, total }: { done: number; total: number }) {
  const percent = total > 0 ? (done / total) * 100 : 0;
  return (
    <div className="mt-x2 flex items-center gap-x2">
      <div
        className="bg-bg-neutral-weak h-x1_5 flex-1 overflow-hidden rounded-full"
        // seed-ignore: SEED 에 가로 진행 막대가 없다 (ProgressCircle 은 원형 로딩 표시라 할 일 진행 수를 보이기에 맞지 않는다) — 토큰만 써서 만든다
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className="bg-bg-brand-solid h-full rounded-full" style={{ width: `${percent}%` }} />
      </div>
      <span className="t3-medium text-fg-neutral-muted shrink-0 tabular-nums">
        {done}/{total}
      </span>
    </div>
  );
}
