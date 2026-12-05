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
  type GoalNewStep,
} from "./goal-form-mobile";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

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

/** 목표 금액 칸을 화면처럼 상태와 함께 그린다. */
function Field({ base }: { base: number | null }) {
  const [value, setValue] = useState<GoalIncrease>(EMPTY_GOAL_INCREASE);
  return <GoalAmountField value={value} onValueChange={setValue} base={base} />;
}

/** 지금 금액과 정한 목표를 줄마다 보여준다. */
const summaryRow = (label: string) =>
  screen.getByText(label, { selector: "dt" }).nextSibling?.textContent;
const expectGoal = (current: string, goal: string) => {
  expect(summaryRow("현재")).toBe(current);
  expect(summaryRow("목표")).toBe(goal);
};

const percentBox = () => screen.getByRole("textbox", { name: "더 모을 비율" }) as HTMLInputElement;
const amountBox = () => screen.getByRole("textbox", { name: "더 모을 금액" }) as HTMLInputElement;
const chooseAmount = () => fireEvent.click(screen.getByRole("radio", { name: "만원 단위" }));

describe("GoalAmountField", () => {
  it("starts with a percent to add and shows the current value", () => {
    render(<Field base={12_345_678} />);
    expect(percentBox().value).toBe("");
    expect(summaryRow("현재")).toBe("1,234만원");
    expect(summaryRow("목표")).toBe("—");
  });

  it("shows the goal from a percent, rounded up to 만원", () => {
    render(<Field base={12_345_678} />);
    fireEvent.change(percentBox(), { target: { value: "10" } });
    expectGoal("1,234만원", "1,359만원");
  });

  it("takes a typed percent", () => {
    render(<Field base={10_000_000} />);
    fireEvent.change(percentBox(), { target: { value: "15" } });
    expectGoal("1,000만원", "1,150만원");
  });

  it("switches to an amount in 만원 and clears the field", () => {
    render(<Field base={10_000_000} />);
    fireEvent.change(percentBox(), { target: { value: "15" } });
    chooseAmount();
    expect(amountBox().value).toBe("");
    expect(screen.getByText("만원")).toBeTruthy();
    fireEvent.change(amountBox(), { target: { value: "250" } });
    expectGoal("1,000만원", "1,250만원");
  });

  it("has no chips", () => {
    render(<Field base={10_000_000} />);
    expect(screen.queryByRole("radio", { name: "+5%" })).toBeNull();
    chooseAmount();
    expect(screen.queryByRole("radio", { name: "+100만원" })).toBeNull();
  });

  it("shows no goal while prices are loading", () => {
    render(<Field base={null} />);
    expect(screen.queryByText("현재", { selector: "dt" })).toBeNull();
  });
});

/** 목표 정하기 폼을 화면처럼 — 단계를 상태로 쥔다. */
function NewForm({
  onPlant,
  valuation = { value: 1_000_000, pricesComplete: true },
}: {
  onPlant: (input: unknown) => void;
  valuation?: { value: number; pricesComplete: boolean };
}) {
  const [step, setStep] = useState<GoalNewStep>("kind");
  return (
    <WithBottomSlot>
      <GoalNewForm
        portfolioId="p1"
        step={step}
        onStepChange={setStep}
        initialKind="tree"
        progress={INITIAL_PLANT_PROGRESS}
        valuation={valuation}
        onPlant={onPlant}
      />
    </WithBottomSlot>
  );
}

const next = () => fireEvent.click(screen.getByRole("button", { name: "다음" }));
const setGoal = () => fireEvent.click(screen.getByRole("button", { name: "목표 정하기" }));

describe("GoalNewForm", () => {
  it("asks one thing per step: plant, then how much more, then the wish", () => {
    render(<NewForm onPlant={vi.fn()} />);
    expect(screen.getByText("어떤 식물을 심을까요?")).toBeTruthy();
    expect(screen.getByText("1/3")).toBeTruthy();
    expect(screen.getByTestId("plant-3d")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    next();
    expect(screen.getByText("얼마나 더 모을까요?")).toBeTruthy();
    expect(screen.getByText("2/3")).toBeTruthy();
    fireEvent.change(percentBox(), { target: { value: "20" } });
    next();
    expect(screen.getByText("목표를 이루면 무엇을 하고 싶나요?")).toBeTruthy();
    expect(screen.getByText("3/3")).toBeTruthy();
  });

  it("does not focus the amount field when the amount step opens, so the keyboard stays down", () => {
    render(<NewForm onPlant={vi.fn()} />);
    next();
    expect(document.activeElement).not.toBe(percentBox());
  });

  it("does not focus the wish field when the wish step opens", () => {
    render(<NewForm onPlant={vi.fn()} />);
    next();
    fireEvent.change(percentBox(), { target: { value: "20" } });
    next();
    expect(document.activeElement).not.toBe(screen.getByRole("textbox"));
  });

  it("sets a goal of the chosen kind with a percent goal and a wish", () => {
    const onPlant = vi.fn();
    render(<NewForm onPlant={onPlant} />);
    fireEvent.click(screen.getByRole("radio", { name: "고사리" }));
    next();
    fireEvent.change(percentBox(), { target: { value: "20" } });
    next();
    fireEvent.change(screen.getByLabelText("이루면 하고 싶은 일"), {
      target: { value: "부모님과 제주 여행" },
    });
    setGoal();
    expect(onPlant).toHaveBeenCalledWith({
      plantKind: "fern",
      wish: "부모님과 제주 여행",
      goalAmount: 1_200_000,
      increase: { mode: "percent", value: 20 },
    });
  });

  it("sets the current value plus an amount typed in 만원, without a wish", () => {
    const onPlant = vi.fn();
    render(<NewForm onPlant={onPlant} />);
    next();
    chooseAmount();
    fireEvent.change(amountBox(), { target: { value: "150" } });
    next();
    setGoal();
    expect(onPlant).toHaveBeenCalledWith({
      plantKind: "tree",
      wish: "",
      goalAmount: 2_500_000,
      increase: { mode: "amount", value: 150 },
    });
  });

  it("sets the goal in 만원 when there is nothing yet to add a percent to", () => {
    render(<NewForm onPlant={vi.fn()} valuation={{ value: 0, pricesComplete: true }} />);
    next();
    expect(screen.getByRole("radio", { name: "% 단위" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("radio", { name: "만원 단위" })).toHaveProperty("checked", true);
  });

  it("stays on the amount step when the percent is above 1,000%", () => {
    render(<NewForm onPlant={vi.fn()} />);
    next();
    fireEvent.change(percentBox(), { target: { value: "1001" } });
    next();
    expect(screen.getByText("1,000%까지 정할 수 있어요.")).toBeTruthy();
    expect(screen.getByText("얼마나 더 모을까요?")).toBeTruthy();
  });

  it("stays on the amount step until something to add is typed", () => {
    render(<NewForm onPlant={vi.fn()} />);
    next();
    next();
    expect(screen.getByText("얼마나 더 모을지 적어 주세요")).toBeTruthy();
    expect(screen.getByText("얼마나 더 모을까요?")).toBeTruthy();
  });

  it("goes back to an earlier step from the progress and keeps what was typed", () => {
    render(<NewForm onPlant={vi.fn()} />);
    next();
    fireEvent.change(percentBox(), { target: { value: "20" } });
    next();
    // 아직 가지 않은 단계는 누를 수 없다 — 지금은 마지막 단계라 앞 두 칸만.
    fireEvent.click(screen.getByRole("button", { name: "2번째 단계 목표 금액" }));
    expect(percentBox().value).toBe("20");
    expect(
      (screen.getByRole("button", { name: "3번째 단계 이루면 하고 싶은 일" }) as HTMLButtonElement)
        .disabled
    ).toBe(true);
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
    fireEvent.click(screen.getByRole("radio", { name: "% 단위" }));
    fireEvent.change(percentBox(), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledWith(1_500_000, { mode: "percent", value: 50 });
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
