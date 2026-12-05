import { type ReactNode, useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  initialPortfolioDraft,
  isDraftChanged,
  type PortfolioDraft,
  PortfolioNewForm,
  type PortfolioNewStep,
} from "./portfolio-new-mobile";

/** 화면 셸처럼 하단 고정 버튼 자리를 준다. */
function WithBottomSlot({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <BottomActionSlotContext.Provider value={slot}>
      {children}
      <div ref={setSlot} />
    </BottomActionSlotContext.Provider>
  );
}

/** 화면처럼 단계와 적은 값을 쥐고 폼을 그린다. */
function Form({
  start = "name",
  initial = initialPortfolioDraft(null),
  onCreate = () => {},
  entryAccountId = null,
}: {
  start?: PortfolioNewStep;
  initial?: PortfolioDraft;
  onCreate?: (draft: PortfolioDraft) => void;
  entryAccountId?: string | null;
}) {
  const [step, setStep] = useState<PortfolioNewStep>(start);
  const [draft, setDraft] = useState(initial);
  return (
    <WithBottomSlot>
      <PortfolioNewForm
        step={step}
        onStepChange={setStep}
        draft={draft}
        onDraftChange={setDraft}
        onCreate={() => onCreate(draft)}
        entryAccountId={entryAccountId}
      />
    </WithBottomSlot>
  );
}

const account = (id: string, accountName: string): InvestmentItem => ({
  id,
  accountName,
  country: "KR",
  accountKind: "general",
  principal: 0,
  holdings: [],
  cashItems: [],
  color: "#000000",
});

const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  usePortfolioStore.getState().resetStore();
  useInvestmentStore.setState({ investments: [] });
});

describe("PortfolioNewForm", () => {
  it("asks the name first and suggests the next default name", () => {
    usePortfolioStore.getState().addPortfolio();
    render(<Form />);
    expect(screen.getByText("포트폴리오 이름을 지어 주세요")).toBeTruthy();
    const name = screen.getByRole("textbox", { name: "포트폴리오 이름" }) as HTMLInputElement;
    expect(name.placeholder).toBe("포트폴리오 2");
  });

  it("goes name → stocks → accounts and keeps what was typed when going back", () => {
    render(<Form />);
    fireEvent.change(screen.getByRole("textbox", { name: "포트폴리오 이름" }), {
      target: { value: "노후 준비" },
    });
    fireEvent.click(button("다음"));
    expect(screen.getByText("종목마다 비중을 정해 주세요")).toBeTruthy();
    fireEvent.click(button("건너뛰기"));
    expect(screen.getByText("어떤 계좌를 이 비중으로 관리할까요?")).toBeTruthy();

    fireEvent.click(button("1번째 단계 이름"));
    expect(
      (screen.getByRole("textbox", { name: "포트폴리오 이름" }) as HTMLInputElement).value
    ).toBe("노후 준비");
  });

  const kodex = (targetPercent: number) => ({
    market: "KOSPI",
    ticker: "069500",
    name: "KODEX 200",
    targetPercent,
  });

  it("shows how much weight is left and asks once before going on under 100%", () => {
    render(
      <Form start="stocks" initial={{ ...initialPortfolioDraft(null), allocations: [kodex(60)] }} />
    );
    expect(screen.getByText("40.0% 남았어요")).toBeTruthy();

    fireEvent.click(button("다음"));
    expect(screen.getByText("비중 합계가 60.0%예요")).toBeTruthy();
    fireEvent.click(button("이대로 넘어가기"));
    expect(screen.getByText("어떤 계좌를 이 비중으로 관리할까요?")).toBeTruthy();
  });

  it("goes on without asking when weights add up to 100%", () => {
    render(
      <Form
        start="stocks"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(100)] }}
      />
    );
    fireEvent.click(button("다음"));
    expect(screen.getByText("어떤 계좌를 이 비중으로 관리할까요?")).toBeTruthy();
  });

  it("does not go on while weights add up to more than 100%", () => {
    render(
      <Form
        start="stocks"
        initial={{
          ...initialPortfolioDraft(null),
          allocations: [kodex(80), { ...kodex(30), ticker: "005930", name: "삼성전자" }],
        }}
      />
    );
    expect(screen.getByText("10.0% 넘었어요")).toBeTruthy();
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);
  });

  it("fills the stocks from the account it was opened from, adding up to 100%", () => {
    useInvestmentStore.setState({
      investments: [
        {
          ...account("acc-1", "ISA"),
          holdings: [
            { id: "h1", market: "KOSPI", ticker: "069500", name: "KODEX 200", quantity: 1 },
            { id: "h2", market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 1 },
          ],
        },
      ],
    });
    render(<Form start="stocks" initial={initialPortfolioDraft("acc-1")} entryAccountId="acc-1" />);
    fireEvent.click(button("ISA 종목으로 채우기"));
    expect(screen.getByText("KODEX 200")).toBeTruthy();
    expect(screen.getByText("삼성전자")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "ISA 종목으로 채우기" })).toBeNull();
  });

  it("says an account linked elsewhere will be moved once it is picked", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "연금")] });
    const other = usePortfolioStore.getState().addPortfolio("안정형");
    usePortfolioStore.getState().setPortfolioAccountIds(other, ["acc-1"]);
    render(<Form start="accounts" />);
    expect(screen.getByText("안정형에 연결됨")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: /연금/ }));
    expect(screen.getByText("안정형에서 옮겨요")).toBeTruthy();
  });

  it("creates with everything picked on the last step", () => {
    useInvestmentStore.setState({
      investments: [account("acc-1", "ISA"), account("acc-2", "연금")],
    });
    const onCreate = vi.fn();
    render(<Form start="accounts" initial={initialPortfolioDraft("acc-1")} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /연금/ }));
    fireEvent.click(button("포트폴리오 만들기"));
    expect(onCreate).toHaveBeenCalledWith({
      name: "",
      allocations: [],
      accountIds: ["acc-1", "acc-2"],
    });
  });
});

describe("isDraftChanged", () => {
  const initial = initialPortfolioDraft("acc-1");

  it("is false for the starting draft, even with the account picked by the entry", () => {
    expect(isDraftChanged(initial, initial)).toBe(false);
  });

  it("is true once a name, a stock or a different account pick is there", () => {
    expect(isDraftChanged({ ...initial, name: "노후" }, initial)).toBe(true);
    expect(
      isDraftChanged(
        {
          ...initial,
          allocations: [{ market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 0 }],
        },
        initial
      )
    ).toBe(true);
    expect(isDraftChanged({ ...initial, accountIds: [] }, initial)).toBe(true);
  });

  it("ignores a name of only spaces", () => {
    expect(isDraftChanged({ ...initial, name: "  " }, initial)).toBe(false);
  });
});
