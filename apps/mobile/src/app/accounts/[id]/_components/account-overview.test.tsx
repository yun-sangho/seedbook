import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountOverview } from "./account-overview";

function renderOverview(props: Partial<Parameters<typeof AccountOverview>[0]> = {}) {
  const onEditPrincipal = vi.fn();
  const onEditCash = vi.fn();
  render(
    <AccountOverview
      value={29_200_745}
      principal={26_000_000}
      cashTotal={300_000}
      needsRebalance={false}
      onEditPrincipal={onEditPrincipal}
      onEditCash={onEditCash}
      {...props}
    />
  );
  return { onEditPrincipal, onEditCash };
}

describe("AccountOverview", () => {
  it("shows the total, profit, principal and cash", () => {
    renderOverview();

    expect(screen.getByText("29,200,745원")).toBeTruthy();
    expect(screen.getByText(/\+3,200,745원/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /투자원금/ })).toBeTruthy();
    expect(screen.getByText("26,000,000원")).toBeTruthy();
    expect(screen.getByRole("button", { name: /현금성 자산/ })).toBeTruthy();
    expect(screen.getByText("300,000원")).toBeTruthy();
  });

  it("opens the editors from the whole row, without separate edit buttons", () => {
    const { onEditPrincipal, onEditCash } = renderOverview();

    expect(screen.queryByText("수정")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /투자원금/ }));
    fireEvent.click(screen.getByRole("button", { name: /현금성 자산/ }));
    expect(onEditPrincipal).toHaveBeenCalledTimes(1);
    expect(onEditCash).toHaveBeenCalledTimes(1);
  });

  it("marks the amount when the account is off its weights", () => {
    renderOverview({ needsRebalance: true });
    expect(screen.getByRole("img", { name: "기준 벗어남" })).toBeTruthy();
  });

  it("has no mark within the weights", () => {
    renderOverview();
    expect(screen.queryByRole("img", { name: "기준 벗어남" })).toBeNull();
  });

  it("drops the 만원 hint when the amount is under 만원", () => {
    renderOverview({ value: 500, principal: 0, cashTotal: 300 });
    expect(screen.getByText("500원")).toBeTruthy();
    expect(screen.queryByText("0원")).toBeNull();
  });

  it("asks for the principal instead of a profit without one", () => {
    renderOverview({ principal: 0 });
    expect(screen.getByText("투자원금을 넣으면 수익이 보여요")).toBeTruthy();
    expect(screen.queryByText(/\+29,200,745원/)).toBeNull();
  });
});
