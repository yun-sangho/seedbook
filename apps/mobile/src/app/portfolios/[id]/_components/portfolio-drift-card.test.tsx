import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioDriftRow } from "./portfolio-drift-card";

const rule = { driftMode: "absolute", driftThresholdPercent: 15 } as PortfolioItem;
const summary = (partial: Partial<PortfolioDriftSummary>) =>
  ({ breachedCount: 0, okCount: 0, ...partial }) as PortfolioDriftSummary;
const noop = () => {};

describe("PortfolioDriftRow", () => {
  it("shows the rule briefly", () => {
    render(
      <PortfolioDriftRow portfolio={rule} summary={summary({})} linkedCount={0} onEdit={noop} />
    );
    expect(screen.getByText("목표 ±15%p")).toBeTruthy();
  });

  it("flags accounts that need rebalancing with a short badge", () => {
    render(
      <PortfolioDriftRow
        portfolio={rule}
        summary={summary({ breachedCount: 2 })}
        linkedCount={3}
        onEdit={noop}
      />
    );
    expect(screen.getByText("기준 벗어남")).toBeTruthy();
  });

  it("says all is well when every linked account is within the rule", () => {
    render(
      <PortfolioDriftRow
        portfolio={rule}
        summary={summary({ okCount: 2 })}
        linkedCount={2}
        onEdit={noop}
      />
    );
    expect(screen.getByText("기준 안")).toBeTruthy();
  });

  it("counts the accounts outside the rule and opens rebalancing", () => {
    const onRebalance = vi.fn();
    render(
      <PortfolioDriftRow
        portfolio={rule}
        summary={summary({ breachedCount: 1, okCount: 1 })}
        linkedCount={2}
        onEdit={noop}
        onRebalance={onRebalance}
      />
    );
    expect(screen.getByText("계좌 2개 중 1개가 기준을 벗어났어요")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "리밸런싱 보기" }));
    expect(onRebalance).toHaveBeenCalled();
  });

  it("says nothing more while every account is within the rule", () => {
    render(
      <PortfolioDriftRow
        portfolio={rule}
        summary={summary({ okCount: 2 })}
        linkedCount={2}
        onEdit={noop}
        onRebalance={noop}
      />
    );
    expect(screen.queryByText(/기준을 벗어났어요/)).toBeNull();
    expect(screen.queryByRole("button", { name: "리밸런싱 보기" })).toBeNull();
  });

  it("leaves out the rebalancing button when the plant row already offers it", () => {
    render(
      <PortfolioDriftRow
        portfolio={rule}
        summary={summary({ breachedCount: 1 })}
        linkedCount={1}
        onEdit={noop}
      />
    );
    expect(screen.getByText("계좌 1개 중 1개가 기준을 벗어났어요")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "리밸런싱 보기" })).toBeNull();
  });
});
