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
  it("does not focus the name field when the name step opens, so the keyboard stays down", async () => {
    render(<Form />);
    // 예전에는 다음 프레임에 이름 칸에 포커스를 줬다 — 프레임이 지난 뒤에도 포커스가 없어야 한다.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(document.activeElement).not.toBe(
      screen.getByRole("textbox", { name: "포트폴리오 이름" })
    );
  });

  it("asks the name first and does not go on until a name is written", () => {
    render(<Form />);
    expect(screen.getByText("포트폴리오 이름을 지어 주세요")).toBeTruthy();
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);

    const name = screen.getByRole("textbox", { name: "포트폴리오 이름" });
    fireEvent.change(name, { target: { value: "   " } });
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(name, { target: { value: "노후 준비" } });
    expect((button("다음") as HTMLButtonElement).disabled).toBe(false);
  });

  const kodex = (targetPercent: number) => ({
    market: "KOSPI",
    ticker: "069500",
    name: "KODEX 200",
    targetPercent,
  });

  it("shows how much weight is left and asks once before going on under 100%", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "ISA")] });
    render(
      <Form
        start="weights"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(60)] }}
      />
    );
    expect(screen.getByText("40.0% 남았어요")).toBeTruthy();

    fireEvent.click(button("다음"));
    expect(screen.getByText("비중 합계가 60.0%예요")).toBeTruthy();
    fireEvent.click(button("이대로 넘어가기"));
    expect(screen.getByText("리밸런싱 기준을 정해 주세요")).toBeTruthy();
  });

  it("goes on without asking when weights add up to 100%", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "ISA")] });
    render(
      <Form
        start="weights"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(100)] }}
      />
    );
    fireEvent.click(button("다음"));
    expect(screen.getByText("리밸런싱 기준을 정해 주세요")).toBeTruthy();
  });

  it("skips the account step and creates from the rule step when there is no account", () => {
    const onCreate = vi.fn();
    render(<Form start="drift" onCreate={onCreate} />);
    expect(screen.getByText("4/4", { normalizer: (t) => t.replace(/\s/g, "") })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /계좌$/ })).toBeNull();
    fireEvent.click(button("포트폴리오 만들기"));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("starts the rule at the default and keeps the rule picked for creating", () => {
    const onCreate = vi.fn();
    render(<Form start="drift" onCreate={onCreate} />);
    const threshold = screen.getByRole("textbox", { name: "벗어남 기준" }) as HTMLInputElement;
    expect(threshold.value).toBe("5");

    fireEvent.click(screen.getByRole("radio", { name: "똑같은 폭으로" }));
    fireEvent.change(threshold, { target: { value: "3" } });
    fireEvent.click(button("포트폴리오 만들기"));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ driftMode: "absolute", driftThreshold: "3" })
    );
  });

  it("does not go on from the rule step while the rule number is empty", () => {
    render(<Form start="drift" />);
    fireEvent.change(screen.getByRole("textbox", { name: "벗어남 기준" }), {
      target: { value: "" },
    });
    expect((button("포트폴리오 만들기") as HTMLButtonElement).disabled).toBe(true);
  });

  it("does not go on while weights add up to more than 100%", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "ISA")] });
    render(
      <Form
        start="weights"
        initial={{
          ...initialPortfolioDraft(null),
          allocations: [kodex(80), { ...kodex(30), ticker: "005930", name: "삼성전자" }],
        }}
      />
    );
    expect(screen.getByText("10.0% 넘었어요")).toBeTruthy();
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);
  });

  const samsung = { market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 0 };

  it("goes name → stocks → weights → rule → accounts and keeps what was typed", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "ISA")] });
    render(<Form initial={{ ...initialPortfolioDraft(null), allocations: [kodex(100)] }} />);
    fireEvent.change(screen.getByRole("textbox", { name: "포트폴리오 이름" }), {
      target: { value: "노후 준비" },
    });
    fireEvent.click(button("다음"));
    expect(screen.getByText("어떤 종목을 담을까요?")).toBeTruthy();
    fireEvent.click(button("다음"));
    expect(screen.getByText("종목마다 비중을 정해 주세요")).toBeTruthy();
    fireEvent.click(button("다음"));
    expect(screen.getByText("리밸런싱 기준을 정해 주세요")).toBeTruthy();
    fireEvent.click(button("다음"));
    expect(screen.getByText("이 포트폴리오로 관리할 계좌를 골라 주세요")).toBeTruthy();

    fireEvent.click(button("1번째 단계 이름"));
    expect(
      (screen.getByRole("textbox", { name: "포트폴리오 이름" }) as HTMLInputElement).value
    ).toBe("노후 준비");
  });

  it("does not go on from the stocks step until a stock is picked", () => {
    render(<Form start="stocks" />);
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "건너뛰기" })).toBeNull();
  });

  const holding = (ticker: string, name: string) => ({
    id: ticker,
    market: "KOSPI",
    ticker,
    name,
    quantity: 1,
  });

  it("does not let an account holding stocks outside the portfolio be picked", () => {
    useInvestmentStore.setState({
      investments: [
        { ...account("acc-1", "ISA"), holdings: [holding("069500", "KODEX 200")] },
        {
          ...account("acc-2", "연금"),
          holdings: [holding("069500", "KODEX 200"), holding("000660", "SK하이닉스")],
        },
      ],
    });
    render(
      <Form
        start="accounts"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(100)] }}
      />
    );
    expect((screen.getByRole("checkbox", { name: /ISA/ }) as HTMLInputElement).disabled).toBe(
      false
    );
    expect((screen.getByRole("checkbox", { name: /연금/ }) as HTMLInputElement).disabled).toBe(
      true
    );
    expect(screen.getByText(/포트폴리오에 없는 종목 1개/)).toBeTruthy();
  });

  it("leaves out the entry account when it holds stocks outside the portfolio", () => {
    useInvestmentStore.setState({
      investments: [{ ...account("acc-1", "ISA"), holdings: [holding("000660", "SK하이닉스")] }],
    });
    const onCreate = vi.fn();
    render(
      <Form
        start="accounts"
        initial={{ ...initialPortfolioDraft("acc-1"), allocations: [kodex(100)] }}
        onCreate={onCreate}
      />
    );
    fireEvent.click(button("포트폴리오 만들기"));
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ accountIds: [] }));
  });

  it("splits evenly on entering the weights step when no weight was set yet", () => {
    render(
      <Form
        start="stocks"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(0), samsung] }}
      />
    );
    fireEvent.click(button("다음"));
    expect(screen.getByText("종목마다 비중을 정해 주세요")).toBeTruthy();
    const kodexWeight = screen.getByRole("textbox", { name: "KODEX 200 비중" }) as HTMLInputElement;
    expect(kodexWeight.value).toBe("50");
  });

  it("keeps weights that were already set (e.g. filled from an account)", () => {
    render(
      <Form
        start="stocks"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(70), samsung] }}
      />
    );
    fireEvent.click(button("다음"));
    expect(
      (screen.getByRole("textbox", { name: "KODEX 200 비중" }) as HTMLInputElement).value
    ).toBe("70");
    expect((screen.getByRole("textbox", { name: "삼성전자 비중" }) as HTMLInputElement).value).toBe(
      ""
    );
  });

  it("updates the total as a weight is typed in the list, and splits evenly on request", () => {
    render(
      <Form
        start="weights"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(50), samsung] }}
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "삼성전자 비중" }), {
      target: { value: "30" },
    });
    expect(screen.getByText("20.0% 남았어요")).toBeTruthy();
    fireEvent.click(button("똑같이 나누기"));
    expect((screen.getByRole("textbox", { name: "삼성전자 비중" }) as HTMLInputElement).value).toBe(
      "50"
    );
    expect(screen.queryByText(/남았어요/)).toBeNull();
    // 이미 100% 여도 언제든 다시 똑같이 나눌 수 있다.
    expect(button("똑같이 나누기")).toBeTruthy();
  });

  it("removes a picked stock on the stocks step", () => {
    render(
      <Form
        start="stocks"
        initial={{ ...initialPortfolioDraft(null), allocations: [kodex(0), samsung] }}
      />
    );
    fireEvent.click(button("삼성전자 빼기"));
    expect(screen.queryByText("삼성전자")).toBeNull();
    expect(screen.getByText("KODEX 200")).toBeTruthy();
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
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "", allocations: [], accountIds: ["acc-1", "acc-2"] })
    );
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

  it("is true once the rebalancing rule is changed", () => {
    expect(isDraftChanged({ ...initial, driftMode: "absolute" }, initial)).toBe(true);
    expect(isDraftChanged({ ...initial, driftThreshold: "3" }, initial)).toBe(true);
  });

  it("ignores a name of only spaces", () => {
    expect(isDraftChanged({ ...initial, name: "  " }, initial)).toBe(false);
  });
});
