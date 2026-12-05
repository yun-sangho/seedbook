import { type ReactNode, useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoalAmountField, GoalEditForm, GoalNewForm, goalNewText } from "./goal-form-mobile";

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

const amountBox = () => screen.getByRole("textbox", { name: "목표 금액" }) as HTMLInputElement;

describe("goalNewText", () => {
  it("plants the first seed without a note on top", () => {
    expect(goalNewText(undefined)).toEqual({
      title: "씨앗 심기",
      description: null,
    });
  });

  it("plants again right after a harvest, naming the harvested wish", () => {
    expect(goalNewText("제주 여행")).toEqual({
      title: "다시 씨앗 심기",
      description: '목표를 달성했어요. 이제 "제주 여행" 해 보세요. 다음 목표도 정할 수 있어요.',
    });
  });

  it("plants again after harvesting a goal without a wish", () => {
    expect(goalNewText("").description).toBe(
      "목표를 달성했어요. 이제 하고 싶었던 일을 해 보세요. 다음 목표도 정할 수 있어요."
    );
  });
});

/** 목표 금액 칸을 화면처럼 상태와 함께 그린다. */
function Field({ base }: { base: number | null }) {
  const [value, setValue] = useState("");
  return <GoalAmountField value={value} onValueChange={setValue} base={base} />;
}

describe("GoalAmountField", () => {
  it("puts the base plus the percent into the field, rounded up to 만원", () => {
    render(<Field base={12_345_678} />);
    fireEvent.click(screen.getByRole("radio", { name: "+10%" }));
    expect(amountBox().value).toBe("1,359");
    expect((screen.getByRole("radio", { name: "+10%" }) as HTMLInputElement).checked).toBe(true);
  });

  it("replaces the field instead of adding up", () => {
    render(<Field base={10_000_000} />);
    fireEvent.click(screen.getByRole("radio", { name: "+500만원" }));
    fireEvent.click(screen.getByRole("radio", { name: "+100만원" }));
    expect(amountBox().value).toBe("1,100");
  });

  it("scales the amount presets to the base", () => {
    render(<Field base={150_000_000} />);
    expect(screen.getByRole("radio", { name: "+1,000만원" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "+5,000만원" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "+1억원" })).toBeTruthy();
  });

  it("tells the base the presets add to", () => {
    render(<Field base={12_345_678} />);
    expect(screen.getByText("1,234만원 기준")).toBeTruthy();
  });

  it("unselects the chip once the amount is typed by hand", () => {
    render(<Field base={10_000_000} />);
    fireEvent.click(screen.getByRole("radio", { name: "+5%" }));
    fireEvent.change(amountBox(), { target: { value: "1,060" } });
    expect(screen.getAllByRole("radio").some((r) => (r as HTMLInputElement).checked)).toBe(false);
  });

  it("has only amount presets without a value", () => {
    render(<Field base={0} />);
    expect(screen.queryByRole("radio", { name: "+5%" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "+100만원" }));
    expect(amountBox().value).toBe("100");
  });

  it("takes the goal in 만원, showing the current value as the placeholder", () => {
    render(<Field base={12_345_678} />);
    expect(screen.getByText("만원")).toBeTruthy();
    expect(amountBox().placeholder).toBe("현재 1,234");
  });

  it("has no presets while prices are loading", () => {
    render(<Field base={null} />);
    expect(screen.queryAllByRole("radio")).toHaveLength(0);
  });
});

describe("GoalNewForm", () => {
  const props = {
    description: null,
    initialKind: "tree" as const,
    progress: INITIAL_PLANT_PROGRESS,
    valuation: { value: 1_000_000, pricesComplete: true },
  };

  it("plants a seed of the chosen kind with a preset goal and a wish", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    fireEvent.click(screen.getByRole("radio", { name: "고사리" }));
    fireEvent.click(screen.getByRole("radio", { name: "+20%" }));
    fireEvent.change(screen.getByLabelText("이루면 하고 싶은 일"), {
      target: { value: "부모님과 제주 여행" },
    });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(onPlant).toHaveBeenCalledWith({
      plantKind: "fern",
      wish: "부모님과 제주 여행",
      goalAmount: 1_200_000,
    });
  });

  it("plants a goal typed in 만원 as 원", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    fireEvent.change(amountBox(), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(onPlant).toHaveBeenCalledWith({ plantKind: "tree", wish: "", goalAmount: 1_500_000 });
  });

  it("refuses a goal not above the current value", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    fireEvent.change(amountBox(), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(screen.getByText("지금 평가금액보다 큰 금액을 적어 주세요")).toBeTruthy();
    expect(onPlant).not.toHaveBeenCalled();
  });

  it("needs a goal", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(screen.getByText("목표 금액을 1만원 이상으로 입력해 주세요")).toBeTruthy();
    expect(onPlant).not.toHaveBeenCalled();
  });
});

describe("GoalEditForm", () => {
  const progress = {
    ...INITIAL_PLANT_PROGRESS,
    growthStage: 1 as const,
    stageGoals: [1_100_000, 1_250_000, 1_450_000, 1_700_000, 2_000_000],
    goalAmount: 1_250_000,
  };

  it("starts from the current goal and saves the preset", () => {
    const onSave = vi.fn();
    render(
      <WithBottomSlot>
        <GoalEditForm
          progress={progress}
          valuation={{ value: 1_000_000, pricesComplete: true }}
          onSave={onSave}
        />
      </WithBottomSlot>
    );
    expect(amountBox().value).toBe("200");
    fireEvent.click(screen.getByRole("radio", { name: "+50%" }));
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledWith(1_500_000);
  });

  it("deletes the goal", () => {
    const onSave = vi.fn();
    render(
      <WithBottomSlot>
        <GoalEditForm
          progress={progress}
          valuation={{ value: 1_000_000, pricesComplete: true }}
          onSave={onSave}
        />
      </WithBottomSlot>
    );
    fireEvent.click(screen.getByRole("button", { name: "목표 지우기" }));
    expect(onSave).toHaveBeenCalledWith(null);
  });

  it("waits for prices before taking a goal", () => {
    const onSave = vi.fn();
    render(
      <WithBottomSlot>
        <GoalEditForm
          progress={progress}
          valuation={{ value: 0, pricesComplete: false }}
          onSave={onSave}
        />
      </WithBottomSlot>
    );
    expect(screen.getAllByText("시세를 불러오는 중이에요").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).not.toHaveBeenCalled();
  });
});
