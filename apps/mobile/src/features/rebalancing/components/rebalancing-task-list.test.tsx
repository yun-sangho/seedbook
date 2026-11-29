import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RebalancingTask } from "../types/types";
import { RebalancingTaskList } from "./rebalancing-task-list";

function task(overrides: Partial<RebalancingTask>): RebalancingTask {
  return {
    id: "t1",
    accountId: "acc",
    allocationId: "t1",
    market: "KRX",
    ticker: "069500",
    name: "KODEX 200",
    action: "sell",
    amount: 100_000,
    price: 20_000,
    quantity: 5,
    priceAsOf: null,
    priceKind: null,
    status: "pending",
    orderedQuantity: null,
    orderedPrice: null,
    filledQuantity: null,
    filledAmount: null,
    ...overrides,
  };
}

describe("RebalancingTaskList", () => {
  it("shows the stock, sell/buy, quantity and amounts in the preview", () => {
    render(
      <RebalancingTaskList
        mode="plan"
        tasks={[
          task({ id: "s", name: "KODEX 200", action: "sell" }),
          task({ id: "b", name: "TIGER 금", action: "buy", price: 10_000, quantity: 3 }),
        ]}
      />
    );

    expect(screen.getByText("KODEX 200")).toBeTruthy();
    expect(screen.getByText("팔기")).toBeTruthy();
    expect(screen.getByText("5주")).toBeTruthy();
    expect(screen.getByText("총 100,000원")).toBeTruthy();
    expect(screen.getByText("주당 20,000원")).toBeTruthy();
    expect(screen.getByText("사기")).toBeTruthy();
    expect(screen.getByText("3주")).toBeTruthy();
  });

  it("keeps the preview read-only — rows are not buttons even with a handler", () => {
    render(<RebalancingTaskList mode="plan" tasks={[task({})]} onOpen={vi.fn()} />);

    expect(screen.queryByRole("button")).toBeNull();
  });

  it("opens a trade when a row is tapped in progress", () => {
    const onOpen = vi.fn();
    render(<RebalancingTaskList mode="progress" tasks={[task({ id: "x" })]} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("button"));

    expect(onOpen).toHaveBeenCalledWith("x");
  });

  it("marks an ordered trade in progress", () => {
    render(
      <RebalancingTaskList
        mode="progress"
        tasks={[task({ status: "ordered", orderedQuantity: 5, orderedPrice: 20_000 })]}
        onOpen={vi.fn()}
      />
    );

    expect(screen.getByText("주문함")).toBeTruthy();
  });

  it("names an untouched trade as not done once the rebalancing ended", () => {
    render(<RebalancingTaskList mode="ended" tasks={[task({})]} />);

    expect(screen.getByText("안 함")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
