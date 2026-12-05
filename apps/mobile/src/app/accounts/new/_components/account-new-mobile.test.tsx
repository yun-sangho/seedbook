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
  accountNewSteps,
  draftHoldings,
  draftLinkPortfolioId,
  initialAccountDraft,
  isAccountDraftChanged,
  mergeHoldings,
  pickPortfolio,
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
}: {
  start?: AccountNewStep;
  initial?: AccountDraft;
  onCreate?: (draft: AccountDraft) => void;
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
  it("does not focus the name field when the name step opens, so the keyboard stays down", () => {
    render(<Form start="name" initial={{ ...initialAccountDraft(null), kind: "isa" }} />);
    expect(document.activeElement).not.toBe(screen.getByRole("textbox", { name: "계좌 이름" }));
  });

  it("does not focus the cash field when the cash step opens", () => {
    render(<Form start="cash" initial={{ ...initialAccountDraft(null), kind: "isa" }} />);
    expect(document.activeElement).not.toBe(screen.getByRole("textbox"));
  });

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

  it("asks the quantity of each picked stock on its own step, after the stocks", () => {
    render(
      <Form
        start="stocks"
        initial={{
          ...initialAccountDraft(null),
          kind: "general",
          directHoldings: [samsung, kodex],
        }}
      />
    );
    expect(screen.queryByRole("textbox", { name: "삼성전자 수량" })).toBeNull();
    fireEvent.click(button("다음"));

    expect(screen.getByText("몇 주씩 갖고 있나요?")).toBeTruthy();
    expect(screen.getByText("4/5")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "삼성전자 수량" }) as HTMLInputElement).value).toBe(
      ""
    );
    expect(
      (screen.getByRole("textbox", { name: "KODEX 200 수량" }) as HTMLInputElement).value
    ).toBe("3");
  });

  it("keeps the quantities typed when going back to the stocks and on again", () => {
    const onCreate = vi.fn();
    render(
      <Form
        start="quantity"
        initial={{ ...initialAccountDraft(null), kind: "general", directHoldings: [samsung] }}
        onCreate={onCreate}
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "삼성전자 수량" }), {
      target: { value: "1200" },
    });
    fireEvent.click(button("3번째 단계 종목"));
    fireEvent.click(button("다음"));
    expect((screen.getByRole("textbox", { name: "삼성전자 수량" }) as HTMLInputElement).value).toBe(
      "1,200"
    );

    fireEvent.click(button("다음"));
    fireEvent.click(button("계좌 만들기"));
    expect(onCreate.mock.calls[0]?.[0].directHoldings).toEqual([{ ...samsung, quantity: 1200 }]);
  });

  it("removes a stock added directly", () => {
    render(
      <Form
        start="stocks"
        initial={{
          ...initialAccountDraft(null),
          kind: "general",
          directHoldings: [samsung, kodex],
        }}
      />
    );
    fireEvent.click(button("삼성전자 빼기"));
    expect(screen.queryByText("삼성전자")).toBeNull();
    expect(screen.getByText("KODEX 200")).toBeTruthy();
  });

  it("adds stocks directly, with bringing them from another account only when one has some", () => {
    const { unmount } = render(
      <Form start="stocks" initial={{ ...initialAccountDraft(null), kind: "general" }} />
    );
    expect(button("종목 추가")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "다른 계좌에서 가져오기" })).toBeNull();
    unmount();

    useInvestmentStore.setState({
      investments: [{ ...account("acc-1", "ISA"), holdings: [{ ...kodex, id: "h1" }] }],
    });
    render(<Form start="stocks" initial={{ ...initialAccountDraft(null), kind: "general" }} />);
    expect(button("다른 계좌에서 가져오기")).toBeTruthy();
  });

  it("offers no choice of way when no portfolio has stocks", () => {
    usePortfolioStore.getState().addPortfolio("빈 화분");
    render(<Form start="stocks" initial={{ ...initialAccountDraft(null), kind: "general" }} />);
    expect(screen.queryByRole("radio", { name: "포트폴리오" })).toBeNull();
    expect(button("종목 추가")).toBeTruthy();
  });

  it("fills the stocks of the picked portfolio and says it will be linked", () => {
    usePortfolioStore
      .getState()
      .addPortfolio("노후 준비", { allocations: [{ ...samsung, targetPercent: 100 }] });
    render(
      <Form
        start="stocks"
        initial={{ ...initialAccountDraft(null, "portfolio"), kind: "general" }}
      />
    );
    expect(screen.getByText("고른 포트폴리오에 연결돼요.")).toBeTruthy();
    expect(button("건너뛰기")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /노후 준비/ }));
    fireEvent.click(button("다음"));
    expect(screen.getByRole("textbox", { name: "삼성전자 수량" })).toBeTruthy();
  });

  it("keeps the stocks of each way apart when switching between them", () => {
    usePortfolioStore
      .getState()
      .addPortfolio("노후 준비", { allocations: [{ ...samsung, targetPercent: 100 }] });
    render(
      <Form
        start="stocks"
        initial={{
          ...initialAccountDraft(null, "portfolio"),
          kind: "general",
          directHoldings: [kodex],
        }}
      />
    );
    expect(screen.queryByText("KODEX 200")).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "직접 추가" }));
    expect(screen.getByText("KODEX 200")).toBeTruthy();
    expect(screen.queryByText("고른 포트폴리오에 연결돼요.")).toBeNull();
  });

  it("creates with everything entered on the last step", () => {
    const onCreate = vi.fn();
    const initial = {
      ...initialAccountDraft(null),
      kind: "isa" as const,
      name: "내 ISA",
      directHoldings: [kodex],
    };
    render(<Form start="cash" initial={initial} onCreate={onCreate} />);
    fireEvent.change(screen.getByRole("textbox", { name: "현금성 자산" }), {
      target: { value: "150000" },
    });
    fireEvent.click(button("계좌 만들기"));
    expect(onCreate).toHaveBeenCalledWith({ ...initial, cash: "150,000" });
  });
});

describe("accountNewSteps", () => {
  it("asks quantities only when there are stocks", () => {
    expect(accountNewSteps(true)).toEqual(["kind", "name", "stocks", "quantity", "cash"]);
    expect(accountNewSteps(false)).toEqual(["kind", "name", "stocks", "cash"]);
  });
});

describe("initialAccountDraft", () => {
  it("starts from the portfolio it was opened from, with its stocks", () => {
    const draft = initialAccountDraft({ id: "pf-1", holdings: [samsung] });
    expect(draft.source).toBe("portfolio");
    expect(draftLinkPortfolioId(draft)).toBe("pf-1");
    expect(draftHoldings(draft)).toEqual([samsung]);
  });
});

describe("draftHoldings and draftLinkPortfolioId", () => {
  const draft = {
    ...initialAccountDraft({ id: "pf-1", holdings: [samsung] }),
    directHoldings: [kodex],
  };

  it("use the stocks of the portfolio and link it when bringing them from a portfolio", () => {
    expect(draftHoldings(draft)).toEqual([samsung]);
    expect(draftLinkPortfolioId(draft)).toBe("pf-1");
  });

  it("use the stocks added directly and link nothing when adding directly", () => {
    const direct = { ...draft, source: "direct" as const };
    expect(draftHoldings(direct)).toEqual([kodex]);
    expect(draftLinkPortfolioId(direct)).toBeNull();
  });
});

describe("isAccountDraftChanged", () => {
  const initial = initialAccountDraft({ id: "pf-1", holdings: [samsung] });

  it("is false for the starting draft, even with the portfolio of the entry", () => {
    expect(isAccountDraftChanged(initial, initial)).toBe(false);
  });

  it("is false after only switching the way of adding stocks", () => {
    expect(isAccountDraftChanged({ ...initial, source: "direct" }, initial)).toBe(false);
  });

  it("is true once a kind, a name, a stock, a quantity or cash is there", () => {
    expect(isAccountDraftChanged({ ...initial, kind: "isa" }, initial)).toBe(true);
    expect(isAccountDraftChanged({ ...initial, name: "내 계좌" }, initial)).toBe(true);
    expect(isAccountDraftChanged({ ...initial, directHoldings: [kodex] }, initial)).toBe(true);
    expect(
      isAccountDraftChanged(
        { ...initial, portfolioHoldings: [{ ...samsung, quantity: 3 }] },
        initial
      )
    ).toBe(true);
    expect(isAccountDraftChanged({ ...initial, cash: "1,000" }, initial)).toBe(true);
  });

  it("ignores a name of only spaces", () => {
    expect(isAccountDraftChanged({ ...initial, name: "  " }, initial)).toBe(false);
  });
});

describe("pickPortfolio", () => {
  it("fills the stocks of the picked portfolio", () => {
    const draft = pickPortfolio(initialAccountDraft(null, "portfolio"), {
      id: "pf-1",
      holdings: [samsung, { ...kodex, quantity: 0 }],
    });
    expect(draft.portfolioId).toBe("pf-1");
    expect(draft.portfolioHoldings).toEqual([samsung, { ...kodex, quantity: 0 }]);
  });

  it("keeps quantities entered for the same stocks when picking another portfolio", () => {
    const before = {
      ...initialAccountDraft({ id: "pf-1", holdings: [] }),
      portfolioHoldings: [kodex],
    };
    const after = pickPortfolio(before, {
      id: "pf-2",
      holdings: [samsung, { ...kodex, quantity: 0 }],
    });
    expect(after.portfolioHoldings).toEqual([samsung, kodex]);
  });

  it("changes nothing when the same portfolio is picked again", () => {
    const draft = initialAccountDraft({ id: "pf-1", holdings: [kodex] });
    expect(pickPortfolio(draft, { id: "pf-1", holdings: [{ ...kodex, quantity: 0 }] })).toBe(draft);
  });
});

describe("mergeHoldings", () => {
  it("adds only stocks not there yet, keeping the quantity already entered", () => {
    expect(mergeHoldings([kodex], [{ ...kodex, quantity: 0 }, samsung])).toEqual([kodex, samsung]);
  });
});
