import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AddHoldingFlow } from "./investment-sheets";

const kodex = { market: "KOSPI", ticker: "069500", name: "KODEX 200", currency: "KRW" };
const samsung = { market: "KOSPI", ticker: "005930", name: "삼성전자", currency: "KRW" };

describe("AddHoldingFlow with fixed choices (account linked to a portfolio)", () => {
  it("offers only the given stocks, then asks the quantity", () => {
    const onAdd = vi.fn();
    render(
      <AddHoldingFlow
        open
        onOpenChange={vi.fn()}
        existingHoldingKeys={new Set()}
        choices={[kodex, samsung]}
        onAdd={onAdd}
      />
    );
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /삼성전자/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "추가하기" }));
    expect(onAdd).toHaveBeenCalledWith(samsung, 3);
  });
});
