import type { DriftRule } from "@mobile/features/portfolio/utils/compute-drift-alert";
import { isDriftBreached } from "@mobile/features/portfolio/utils/compute-drift-alert";
import type { RebalancingGapRow } from "@mobile/features/portfolio/utils/compute-rebalancing-gap";
import {
  driftPercent,
  driftUnit,
  formatDriftPercent,
} from "@mobile/features/portfolio/utils/drift-percent";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { m } from "@seedbook/domain/copy";

/** "목표 30.0% · 지금 36.2%". 이격은 행 오른쪽에 따로 둔다 (`DriftValue`). */
export function PercentLine({ row }: { row: RebalancingGapRow }) {
  useCopyVersion();
  return (
    <span className="tabular-nums">
      {m.rebalancing_account_percent_line({
        target: row.targetPercent.toFixed(1),
        actual: row.actualPercent.toFixed(1),
      })}
    </span>
  );
}

/**
 * 이격률 "+20.7%". 포트폴리오의 계산 방식(`driftMode`)을 따르고 목표보다 많으면 +.
 * 부호와 상관없이 경고 색으로 보여주고, 이격 기준을 넘으면 굵게.
 */
export function DriftValue({ row, rule }: { row: RebalancingGapRow; rule: DriftRule }) {
  return (
    <span
      className={cn(
        "t4-regular tabular-nums text-fg-warning",
        isDriftBreached(row, rule) && "font-bold"
      )}
    >
      {formatDriftPercent(driftPercent(row, rule.driftMode), driftUnit(row, rule.driftMode))}
    </span>
  );
}
