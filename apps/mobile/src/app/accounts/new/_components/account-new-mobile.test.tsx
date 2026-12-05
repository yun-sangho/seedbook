import { type ReactNode, useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type AccountDraft,
  AccountNewForm,
  type AccountNewStep,
  initialAccountDraft,
  isAccountDraftChanged,
  mergeHoldings,
  withHoldings,
} from "./account-new-mobile";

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
  start = "kind",
  initial = initialAccountDraft(null),
  onCreate = () => {},
  entryPortfolioId = null,
}: {
  start?: AccountNewStep;
  initial?: AccountDraft;
  onCreate?: (draft: AccountDraft) => void;
  entryPortfolioId?: string | null;
}) {
  const [step, setStep] = useState<AccountNewStep>(start);
  const [draft, setDraft] = useState(initial);
  return (
    <WithBottomSlot>
      <AccountNewForm
        step={step}
        onStepChange={setStep}
        draft={draft}
        onDraftChange={setDraft}
        onCreate={() => onCreate(draft)}
        entryPortfolioId={entryPortfolioId}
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

const samsung = { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 0 };
const kodex = { market: "KOSPI", ticker: "069500", name: "KODEX 200", quantity: 3 };

const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  usePortfolioStore.getState().resetStore();
  useInvestmentStore.setState({ investments: [] });
});

describe("AccountNewForm", () => {
  it("asks the kind first and does not go on until one is picked", () => {
    render(<Form />);
    expect(screen.getByText("어떤 계좌인가요?")).toBeTruthy();
    expect((button("다음") as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: "ISA 계좌" }));
    expect((button("다음") as HTMLButtonElement).disabled).toBe(false);
  });

  it("suggests the default name of the picked kind", () => {
    useInvestmentStore.setState({ investments: [account("acc-1", "일반")] });
    render(<Form start="name" initial={{ ...initialAccountDraft(null), kind: "isa" }} />);
    const name = screen.getByRole("textbox", { name: "계좌 이름" }) as HTMLInputElement;
    expect(name.placeholder).toBe("ISA 계좌 2");
  });

  it("goes kind → name → stocks → cash and keeps what was typed when going back", () => {
    render(<Form />);
    fireEvent.click(screen.getByRole("radio", { name: "IRP 계좌" }));
    fireEvent.click(button("다음"));
    fireEvent.change(screen.getByRole("textbox", { name: "계좌 이름" }), {
      target: { value: "회사 IRP" },
    });
    fireEvent.click(button("다음"));
    expect(screen.getByText("어떤 종목을 갖고 있나요?")).toBeTruthy();
    fireEvent.click(button("건너뛰기"));
    expect(screen.getByText("현금성 자산이 얼마인가요?")).toBeTruthy();

    fireEvent.click(button("2번째 단계 이름"));
    expect((screen.getByRole("textbox", { name: "계좌 이름" }) as HTMLInputElement).value).toBe(
      "회사 IRP"
    );
  });

  it("asks for the quantity of stocks brought in without one", () => {
    render(
      <Form
        start="stocks"
        initial={{ ...initialAccountDraft(null), kind: "general", holdings: [samsung, kodex] }}
      />
    );
    expect(screen.getByText("수량을 적어 주세요")).toBeTruthy();
    expect(screen.getByText("3주")).toBeTruthy();
    expect(button("다음")).toBeTruthy();
  });

  it("offers bringing stocks in only when a portfolio or account has some", () => {
    const { unmount } = render(
      <Form start="stocks" initial={{ ...initialAccountDraft(null), kind: "general" }} />
    );
    expect(screen.queryByRole("button", { name: "가져오기" })).toBeNull();
    unmount();

    useInvestmentStore.setState({
      investments: [{ ...account("acc-1", "ISA"), holdings: [{ ...kodex, id: "h1" }] }],
    });
    render(<Form start="stocks" initial={{ ...initialAccountDraft(null), kind: "general" }} />);
    expect(button("가져오기")).toBeTruthy();
  });

  it("says which portfolio the account will be linked to", () => {
    const id = usePortfolioStore.getState().addPortfolio("노후 준비");
    render(
      <Form
        start="stocks"
        initial={{ ...initialAccountDraft(id), kind: "general" }}
        entryPortfolioId={id}
      />
    );
    expect(screen.getByText("만들면 노후 준비에 연결해요.")).toBeTruthy();
  });

  it("says it will not link when the account holds a stock the portfolio does not have", () => {
    const id = usePortfolioStore.getState().addPortfolio("노후 준비");
    render(
      <Form
        start="stocks"
        initial={{ ...initialAccountDraft(id), kind: "general", holdings: [kodex] }}
        entryPortfolioId={id}
      />
    );
    expect(screen.queryByText("만들면 노후 준비에 연결해요.")).toBeNull();
    expect(
      screen.getByText(
        "노후 준비에 없는 종목이 있어 연결하지 않아요. 만든 뒤 포트폴리오에 종목을 담고 연결해 주세요."
      )
    ).toBeTruthy();
  });

  it("creates with everything entered on the last step", () => {
    const onCreate = vi.fn();
    render(
      <Form
        start="cash"
        initial={{ ...initialAccountDraft(null), kind: "isa", name: "내 ISA", holdings: [kodex] }}
        onCreate={onCreate}
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "현금성 자산" }), {
      target: { value: "150000" },
    });
    fireEvent.click(button("계좌 만들기"));
    expect(onCreate).toHaveBeenCalledWith({
      kind: "isa",
      name: "내 ISA",
      holdings: [kodex],
      linkPortfolioId: null,
      cash: "150,000",
    });
  });
});

describe("isAccountDraftChanged", () => {
  const initial = initialAccountDraft("pf-1");

  it("is false for the starting draft, even with the portfolio of the entry", () => {
    expect(isAccountDraftChanged(initial, initial)).toBe(false);
  });

  it("is true once a kind, a name, a stock or cash is there", () => {
    expect(isAccountDraftChanged({ ...initial, kind: "isa" }, initial)).toBe(true);
    expect(isAccountDraftChanged({ ...initial, name: "내 계좌" }, initial)).toBe(true);
    expect(isAccountDraftChanged({ ...initial, holdings: [kodex] }, initial)).toBe(true);
    expect(isAccountDraftChanged({ ...initial, cash: "1,000" }, initial)).toBe(true);
  });

  it("ignores a name of only spaces", () => {
    expect(isAccountDraftChanged({ ...initial, name: "  " }, initial)).toBe(false);
  });
});

describe("withHoldings", () => {
  it("drops the link of a brought-in portfolio once every stock is removed", () => {
    const draft = { ...initialAccountDraft(null), holdings: [kodex], linkPortfolioId: "pf-2" };
    expect(withHoldings(draft, [], null).linkPortfolioId).toBeNull();
  });

  it("keeps the link of the portfolio it was opened from", () => {
    const draft = { ...initialAccountDraft("pf-1"), holdings: [kodex] };
    expect(withHoldings(draft, [], "pf-1").linkPortfolioId).toBe("pf-1");
  });
});

describe("mergeHoldings", () => {
  it("adds only stocks not there yet, keeping the quantity already entered", () => {
    expect(mergeHoldings([kodex], [{ ...kodex, quantity: 0 }, samsung])).toEqual([kodex, samsung]);
  });
});
