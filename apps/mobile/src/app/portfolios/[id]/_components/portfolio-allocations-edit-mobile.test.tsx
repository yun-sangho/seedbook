import { type ReactNode, useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import type { NewAllocation } from "@mobile/features/portfolio/stores/portfolio-store";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AllocationsEditForm, type AllocationsEditStep } from "./portfolio-allocations-edit-mobile";

function WithBottomSlot({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <BottomActionSlotContext.Provider value={slot}>
      {children}
      <div ref={setSlot} />
    </BottomActionSlotContext.Provider>
  );
}

/** 화면처럼 단계와 고친 값을 쥐고 폼을 그린다. 저장하면 그때의 종목을 넘긴다. */
function Form({
  steps,
  initial,
  onSave,
  lockedKeys = new Set<string>(),
}: {
  steps: readonly AllocationsEditStep[];
  initial: NewAllocation[];
  onSave: (allocations: NewAllocation[]) => void;
  lockedKeys?: ReadonlySet<string>;
}) {
  const [step, setStep] = useState<AllocationsEditStep>(steps[0] ?? "weights");
  const [allocations, setAllocations] = useState(initial);
  return (
    <WithBottomSlot>
      <AllocationsEditForm
        portfolioId="p1"
        lockedKeys={lockedKeys}
        steps={steps}
        step={step}
        onStepChange={setStep}
        allocations={allocations}
        onAllocationsChange={setAllocations}
        onSave={() => onSave(allocations)}
      />
    </WithBottomSlot>
  );
}

const kodex = { market: "KOSPI", ticker: "069500", name: "KODEX 200", targetPercent: 60 };
const samsung = { market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 40 };
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const weight = (name: string) => screen.getByRole("textbox", { name: `${name} 비중` });

describe("AllocationsEditForm", () => {
  it("비중 수정: saves the weights typed in the list", () => {
    const onSave = vi.fn();
    render(<Form steps={["weights"]} initial={[kodex, samsung]} onSave={onSave} />);
    fireEvent.change(weight("KODEX 200"), { target: { value: "70" } });
    fireEvent.change(weight("삼성전자"), { target: { value: "30" } });
    fireEvent.click(button("저장"));
    expect(onSave).toHaveBeenCalledWith([
      { ...kodex, targetPercent: 70 },
      { ...samsung, targetPercent: 30 },
    ]);
  });

  it("비중 수정: cannot save over 100%, and asks once under 100%", () => {
    const onSave = vi.fn();
    render(<Form steps={["weights"]} initial={[kodex, samsung]} onSave={onSave} />);
    fireEvent.change(weight("KODEX 200"), { target: { value: "80" } });
    expect(button("저장").disabled).toBe(true);

    fireEvent.change(weight("KODEX 200"), { target: { value: "50" } });
    fireEvent.click(button("저장"));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(button("이대로 저장"));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("종목 추가: removes a stock on the first step, then sets weights before saving", () => {
    const onSave = vi.fn();
    render(<Form steps={["stocks", "weights"]} initial={[kodex, samsung]} onSave={onSave} />);
    expect(screen.getByText("어떤 종목을 담을까요?")).toBeTruthy();
    fireEvent.click(button("삼성전자 빼기"));
    fireEvent.click(button("다음"));
    expect(screen.getByText("종목마다 비중을 정해 주세요")).toBeTruthy();
    fireEvent.change(weight("KODEX 200"), { target: { value: "100" } });
    fireEvent.click(button("저장"));
    expect(onSave).toHaveBeenCalledWith([{ ...kodex, targetPercent: 100 }]);
  });

  it("종목 추가: does not save a portfolio with no stock left", () => {
    render(<Form steps={["stocks", "weights"]} initial={[kodex]} onSave={vi.fn()} />);
    fireEvent.click(button("KODEX 200 빼기"));
    expect(button("다음").disabled).toBe(true);
  });

  it("종목 추가: keeps stocks already in the portfolio when an account is linked", () => {
    render(
      <Form
        steps={["stocks", "weights"]}
        initial={[kodex, samsung]}
        lockedKeys={new Set(["KOSPI:069500"])}
        onSave={vi.fn()}
      />
    );
    expect(screen.queryByRole("button", { name: "KODEX 200 빼기" })).toBeNull();
    expect(button("삼성전자 빼기")).toBeTruthy();
    expect(screen.getByText("연결된 계좌가 있어 담긴 종목은 뺄 수 없어요.")).toBeTruthy();
  });
});
