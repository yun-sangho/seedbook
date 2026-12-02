import type { RebalancingTaskSection } from "@seedbook/domain/collapsed-sections";

/** 섹션 하나를 접거나 편다. */
export function toggleCollapsedSection(
  collapsed: readonly RebalancingTaskSection[],
  section: RebalancingTaskSection
): RebalancingTaskSection[] {
  return collapsed.includes(section)
    ? collapsed.filter((s) => s !== section)
    : [...collapsed, section];
}
