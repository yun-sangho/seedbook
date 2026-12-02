import type { DriftMode, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { m } from "@seedbook/domain/copy";

/**
 * 이격률 (%). 목표보다 많이 들고 있으면 +, 모자라면 −.
 *
 * - `relative`: (현재 − 목표) ÷ 목표 × 100. 목표 20% 에 현재 25% 면 +25%.
 *   목표가 0 인 행(예수금 등)은 비율을 정의할 수 없어 %p 차이(현재 비중)로 본다.
 * - `absolute`: 현재 − 목표 (%p). 목표 20% 에 현재 25% 면 +5%.
 *
 * `RebalancingGapRow.gapPercent` 는 "얼마나 사야 하나" 관점의 %p 라 부호가 반대(목표 − 현재)다.
 * 이격으로 보여주거나 판정할 때는 이 함수를 쓴다.
 */
export function driftPercent(
  row: { targetPercent: number; actualPercent: number },
  mode: DriftMode
): number {
  const diff = row.actualPercent - row.targetPercent;
  if (mode === "absolute" || row.targetPercent <= 0) return diff;
  return (diff / row.targetPercent) * 100;
}

/** 이격률의 단위 — 비중 차이로 재면 `%p`, 목표에 비례해 재면 `%`. 목표가 0 인 행은 `driftPercent` 가 차이로 잰다. */
export function driftUnit(row: { targetPercent: number }, mode: DriftMode): "%" | "%p" {
  return mode === "absolute" || row.targetPercent <= 0 ? "%p" : "%";
}

/** "+6.2%" / "-3.1%p" / "0.0%" — 소수 첫째 자리, 반올림해 0 이면 부호를 붙이지 않는다. */
export function formatDriftPercent(value: number, unit: "%" | "%p" = "%"): string {
  const rounded = value.toFixed(1);
  if (Number(rounded) === 0) return `0.0${unit}`;
  return `${value > 0 ? "+" : ""}${rounded}${unit}`;
}

type DriftRuleInput = Pick<PortfolioItem, "driftMode" | "driftThresholdPercent">;

/** 소수 첫째 자리까지, 끝의 0 은 뺀다 (17 / 10.2). */
const formatPercentNumber = (value: number) => String(Number(value.toFixed(1)));

/** 벗어남 기준을 문장 조각으로. "목표 비중의 15% 넘게" / "목표 비중에서 5%p 넘게" (뒤에 "벗어나면"). */
export function describeDriftRule(rule: DriftRuleInput): string {
  const threshold = formatPercentNumber(rule.driftThresholdPercent);
  return rule.driftMode === "relative"
    ? m.portfolios_drift_rule_relative({ threshold })
    : m.portfolios_drift_rule_absolute({ threshold });
}

/**
 * 벗어남 기준을 짧게 (한 줄 요약용). "비중 ±5%p" / "비중의 ±15%". 식물의 "목표" 와 헷갈리지 않게 비중 쪽
 * 말에는 "목표" 를 쓰지 않는다 (사용자 결정 2026-11-30).
 */
export function describeDriftRuleShort(rule: DriftRuleInput): string {
  const threshold = formatPercentNumber(rule.driftThresholdPercent);
  return rule.driftMode === "relative"
    ? m.portfolios_detail_rule_relative_short({ threshold })
    : m.portfolios_detail_rule_absolute_short({ threshold });
}

/**
 * 기준을 실제 숫자로 풀어 쓴 예시의 조각. 화면에서 "비중 20% → 17%~23% 밖이면 기준 벗어남" 로 쓰고
 * 범위를 강조한다. 범위는 0% ~ 100% 안으로 자르고, 임계값이 0 이면 범위가 없다 (`null` —
 * 조금만 달라도 기준 벗어남).
 */
export function driftRuleExample(
  rule: DriftRuleInput,
  targetPercent: number
): { target: string; range: string | null } {
  const target = `${formatPercentNumber(targetPercent)}%`;
  if (rule.driftThresholdPercent <= 0) return { target, range: null };
  const margin =
    rule.driftMode === "relative"
      ? (targetPercent * rule.driftThresholdPercent) / 100
      : rule.driftThresholdPercent;
  const low = formatPercentNumber(Math.max(0, targetPercent - margin));
  const high = formatPercentNumber(Math.min(100, targetPercent + margin));
  return { target, range: `${low}%~${high}%` };
}

/** 예시에 쓸 목표 비중 — 포트폴리오에서 가장 큰 목표. 양수 목표가 없으면 20%. */
export function exampleTargetPercent(allocations: { targetPercent: number }[]): number {
  const max = Math.max(0, ...allocations.map((a) => a.targetPercent));
  return max > 0 ? max : 20;
}
