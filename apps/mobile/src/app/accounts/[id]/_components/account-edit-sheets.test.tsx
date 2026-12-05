import type { StockHolding } from "@mobile/features/investments/types/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EditAmountSheet, EditHoldingSheet } from "./account-edit-sheets";

const holding: StockHolding = {
  id: "h1",
  market: "KOSPI",
  ticker: "005930",
  name: "삼성전자",
  quantity: 10,
};

function renderHoldingSheet() {
  const onDelete = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <EditHoldingSheet
      open
      onOpenChange={onOpenChange}
      holding={holding}
      price={70000}
      onSave={vi.fn()}
      onDelete={onDelete}
    />
  );
  return { onDelete, onOpenChange };
}

describe("EditHoldingSheet", () => {
  it("asks before deleting a holding", () => {
    const { onDelete } = renderHoldingSheet();

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));

    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText('"삼성전자" 종목을 삭제할까요?')).toBeTruthy();
  });

  it("deletes the holding once confirmed", () => {
    const { onDelete } = renderHoldingSheet();

    fireEvent.click(screen.getByRole("button", { name: "삭제" }));
    // 시트의 [삭제] 다음에 확인 창의 [삭제]가 뜬다.
    const confirm = screen.getAllByText("삭제").at(-1) as HTMLElement;
    fireEvent.click(confirm);

    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe("EditHoldingSheet without delete", () => {
  it("offers no delete when deleting is not allowed (account linked to a portfolio)", () => {
    render(
      <EditHoldingSheet
        open
        onOpenChange={vi.fn()}
        holding={holding}
        price={70000}
        onSave={vi.fn()}
        onDelete={null}
      />
    );
    expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
    expect(screen.getByRole("button", { name: "저장" })).toBeTruthy();
  });
});

describe("EditAmountSheet", () => {
  it("shows the description it is given", () => {
    render(
      <EditAmountSheet
        open
        onOpenChange={vi.fn()}
        title="투자원금"
        description="이 계좌에 지금까지 넣은 돈을 합친 금액이에요."
        value={0}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByText("이 계좌에 지금까지 넣은 돈을 합친 금액이에요.")).toBeTruthy();
  });
});
