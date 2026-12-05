import { type ReactNode, useState } from "react";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_GOAL_INCREASE,
  GoalAmountField,
  GoalEditForm,
  type GoalIncrease,
  GoalNewForm,
  goalNewText,
} from "./goal-form-mobile";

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
  const [value, setValue] = useState<GoalIncrease>(EMPTY_GOAL_INCREASE);
  return <GoalAmountField value={value} onValueChange={setValue} base={base} />;
}

const percentBox = () => screen.getByRole("textbox", { name: "더 모을 비율" }) as HTMLInputElement;
const amountBox = () => screen.getByRole("textbox", { name: "더 모을 금액" }) as HTMLInputElement;
const chooseAmount = () => fireEvent.click(screen.getByRole("radio", { name: "금액 더 모으기" }));

describe("GoalAmountField", () => {
  it("starts with a percent to add and shows the current value", () => {
    render(<Field base={12_345_678} />);
    expect(percentBox().value).toBe("");
    expect(screen.getByText("현재 1,234만원")).toBeTruthy();
  });

  it("puts a percent chip into the field and shows the goal, rounded up to 만원", () => {
    render(<Field base={12_345_678} />);
    fireEvent.click(screen.getByRole("radio", { name: "+10%" }));
    expect(percentBox().value).toBe("10");
    expect(screen.getByText("현재 1,234만원 → 목표 1,359만원")).toBeTruthy();
  });

  it("takes a typed percent", () => {
    render(<Field base={10_000_000} />);
    fireEvent.change(percentBox(), { target: { value: "15" } });
    expect(screen.getByText("현재 1,000만원 → 목표 1,150만원")).toBeTruthy();
  });

  it("switches to an amount in 만원 and clears the field", () => {
    render(<Field base={10_000_000} />);
    fireEvent.change(percentBox(), { target: { value: "15" } });
    chooseAmount();
    expect(amountBox().value).toBe("");
    expect(screen.getByText("만원")).toBeTruthy();
    fireEvent.change(amountBox(), { target: { value: "250" } });
    expect(screen.getByText("현재 1,000만원 → 목표 1,250만원")).toBeTruthy();
  });

  it("scales the amount chips to the base and replaces the field", () => {
    render(<Field base={150_000_000} />);
    chooseAmount();
    expect(screen.getByRole("radio", { name: "+1억원" })).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "+5,000만원" }));
    fireEvent.click(screen.getByRole("radio", { name: "+1,000만원" }));
    expect(amountBox().value).toBe("1,000");
  });

  it("unselects the chip once the value is typed by hand", () => {
    render(<Field base={10_000_000} />);
    fireEvent.click(screen.getByRole("radio", { name: "+5%" }));
    fireEvent.change(percentBox(), { target: { value: "6" } });
    expect((screen.getByRole("radio", { name: "+5%" }) as HTMLInputElement).checked).toBe(false);
  });

  it("has no percent chips without a value", () => {
    render(<Field base={0} />);
    expect(screen.queryByRole("radio", { name: "+5%" })).toBeNull();
    chooseAmount();
    fireEvent.click(screen.getByRole("radio", { name: "+100만원" }));
    expect(amountBox().value).toBe("100");
  });

  it("has no chips or goal while prices are loading", () => {
    render(<Field base={null} />);
    expect(screen.queryByRole("radio", { name: "+5%" })).toBeNull();
    expect(screen.queryByText(/현재/)).toBeNull();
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

  it("plants the current value plus an amount typed in 만원", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    chooseAmount();
    fireEvent.change(amountBox(), { target: { value: "150" } });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(onPlant).toHaveBeenCalledWith({ plantKind: "tree", wish: "", goalAmount: 2_500_000 });
  });

  it("needs something to add", () => {
    const onPlant = vi.fn();
    render(
      <WithBottomSlot>
        <GoalNewForm {...props} onPlant={onPlant} />
      </WithBottomSlot>
    );
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(screen.getByText("얼마나 더 모을지 적어 주세요")).toBeTruthy();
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

  it("starts from how much the current goal adds and saves a percent", () => {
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
    expect(amountBox().value).toBe("100");
    fireEvent.click(screen.getByRole("radio", { name: "% 더 모으기" }));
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
