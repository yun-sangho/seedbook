import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioRuleSection } from "./portfolio-rule-section";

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
      exampleTarget={20}
      summary={summary}
      linkedCount={linkedCount}
      onEdit={onEdit}
      onRebalance={onRebalance}
    />
  );
}

describe("PortfolioRuleSection", () => {
  it("names the section as this portfolio's rule", () => {
    renderSection();
    expect(screen.getByRole("region", { name: "이 포트폴리오의 기준" })).toBeTruthy();
  });

  it("shows the rule and what it means in numbers", () => {
    renderSection();
    expect(screen.getByText("비중 ±5%p")).toBeTruthy();
    expect(screen.getByRole("button", { name: /비중 ±5%p/ }).textContent).toContain(
      "비중 20% → 15%~25% 밖이면 기준 벗어남"
    );
  });

  it("opens the rule to change it", () => {
    const onEdit = vi.fn();
    renderSection({ onEdit });
    fireEvent.click(screen.getByRole("button", { name: /비중 ±5%p/ }));
    expect(onEdit).toHaveBeenCalled();
  });

  it("says the portfolio is within the rule", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 2 }, linkedCount: 2 });
    expect(screen.getByText("기준 안")).toBeTruthy();
    expect(screen.queryByText(/기준을 벗어났어요/)).toBeNull();
  });

  it("counts the accounts outside the rule and opens rebalancing", () => {
    const onRebalance = vi.fn();
    renderSection({ summary: { breachedCount: 1, okCount: 1 }, linkedCount: 2, onRebalance });
    expect(screen.getByText("기준 벗어남")).toBeTruthy();
    expect(screen.getByText(/계좌 2개 중 1개가 기준을 벗어났어요/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "리밸런싱 하러 가기" }));
    expect(onRebalance).toHaveBeenCalled();
  });

  it("shows no status without linked accounts", () => {
    renderSection({ summary: { breachedCount: 0, okCount: 0 }, linkedCount: 0 });
    expect(screen.queryByText("기준 안")).toBeNull();
    expect(screen.queryByText("기준 벗어남")).toBeNull();
  });
});
