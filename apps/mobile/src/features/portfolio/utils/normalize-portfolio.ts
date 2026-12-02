import { DEFAULT_DRIFT_MODE } from "@mobile/features/portfolio/types/constants";
import type { DriftMode, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { listOf, finiteNumber as num, text } from "@mobile/lib/sync/normalize-values";
import { readGoals } from "./read-goals";

// 방식이 없거나 모르는 값이면 기본 방식 (레코드 정의의 기본값과 같다).
const driftMode = (value: unknown): DriftMode =>
  value === "relative" || value === "absolute" ? value : DEFAULT_DRIFT_MODE;

type Allocation = PortfolioItem["allocations"][number];

const normalizeAllocation = (a: Allocation): Allocation => ({
  ...a,
  id: text(a.id),
  market: text(a.market),
  ticker: text(a.ticker),
  name: text(a.name),
  targetPercent: num(a.targetPercent),
});

/** 저장 전 값 정리 — 레코드 정의가 받는 값으로. 모르는 필드는 남긴다. */
export function normalizePortfolio(item: PortfolioItem): PortfolioItem {
  return {
    ...item,
    name: text(item.name),
    color: text(item.color),
    accountIds: listOf(item.accountIds).filter((id) => typeof id === "string"),
    driftMode: driftMode(item.driftMode),
    // 정의는 음수를 받지 않는다.
    driftThresholdPercent: Math.max(0, num(item.driftThresholdPercent)),
    goals: readGoals(item.goals),
    driftSince: typeof item.driftSince === "string" ? item.driftSince : null,
    allocations: listOf(item.allocations).map(normalizeAllocation),
  };
}
