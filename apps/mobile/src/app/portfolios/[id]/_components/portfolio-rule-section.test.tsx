import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioRuleSection } from "./portfolio-rule-section";

/** 기준 줄 전체 글자 (제목 + 옆 값). */
const ruleRow = () => screen.getByText("리밸런싱 기준").closest("li")?.textContent;

const rule = { driftMode: "absolute", driftThresholdPercent: 5 } as PortfolioItem;

function renderSection({
  summary = { breachedCount: 0, okCount: 1 },
  linkedCount = 1,
  onEdit = vi.fn(),
  onRebalance = vi.fn(),
}: {
  summary?: PortfolioDriftSummary;
  linkedCount?: number;
  onEdit?: () => void;
  onRebalance?: () => void;
} = {}) {
  return render(
    <PortfolioRuleSection
      portfolio={rule}
      summary={summary}
      linkedCount={linkedCount}
      onEdit={onEdit}
      onRebalance={onRebalance}
    />
  );
}

describe("PortfolioRuleSection", () => {
  it("puts the rebalancing rule on one line", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 0 }, linkedCount: 0 });
    expect(ruleRow()).toBe("리밸런싱 기준비중 ±5%p");
  });

  it("opens the rule to change it", () => {
    const onEdit = vi.fn();
    renderSection({ onEdit });
    fireEvent.click(screen.getByRole("button", { name: /리밸런싱 기준/ }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("says every account is within the rule", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 2 }, linkedCount: 2 });
    expect(screen.getByText("모든 계좌가 기준에 맞아요.")).toBeTruthy();
    expect(ruleRow()).toBe("리밸런싱 기준비중 ±5%p");
    expect(screen.queryByText(/기준을 벗어난/)).toBeNull();
  });

  it("does not say every account is within the rule while some cannot be checked", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 1 }, linkedCount: 2 });
    expect(screen.queryByText(/모든 계좌/)).toBeNull();
  });

  it("says it once when accounts are outside the rule, with the way to rebalance", () => {
    const onRebalance = vi.fn();
    renderSection({ summary: { breachedCount: 1, okCount: 1 }, linkedCount: 2, onRebalance });
    expect(screen.getByText(/기준을 벗어난 계좌가 있어요/)).toBeTruthy();
    // 경고 상자가 말하니 줄의 배지는 두지 않는다.
    expect(screen.queryByText("기준 벗어남")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "리밸런싱 하러 가기" }));
    expect(onRebalance).toHaveBeenCalled();
  });

  it("shows no status without linked accounts", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 0 }, linkedCount: 0 });
    expect(screen.queryByText(/모든 계좌/)).toBeNull();
    expect(screen.queryByText(/기준을 벗어난/)).toBeNull();
  });
});
