import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GardenTotalHeader } from "./garden-overview-list";

vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push: vi.fn() }) }));
vi.mock("@mobile/app/_stack/stack-control", () => ({ switchTab: vi.fn() }));

/** 현금만 있는 계좌 (시세 없이 평가금액이 정해진다). */
const cashAccount: InvestmentItem = {
  id: "acc-1",
  accountName: "내 ISA",
  country: "KR",
  accountKind: "isa",
  principal: 70_000_000,
  holdings: [],
  cashItems: [{ id: "c1", label: "예수금", amount: 75_671_234 }],
  color: "#000",
};

describe("GardenTotalHeader", () => {
  it("shows the total in 만원 and, below it, down to the last won", () => {
    render(<GardenTotalHeader investments={[cashAccount]} onOpen={() => {}} />);

    expect(screen.getByText("7,567만원")).toBeInTheDocument();
    expect(screen.getByText("75,671,234원")).toBeInTheDocument();
  });

  it("opens the total value screen from the › button", () => {
    const onOpen = vi.fn();
    render(<GardenTotalHeader investments={[cashAccount]} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("button", { name: "총 평가금액 자세히 보기" }));

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
