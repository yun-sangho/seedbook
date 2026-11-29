import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  EditPlantGoalSheet,
  EditPlantWishSheet,
  PlantSeasonSheet,
  plantSeasonSheetText,
} from "./portfolio-plant-card";

describe("EditPlantWishSheet", () => {
  const sheetProps = { open: true, onOpenChange: vi.fn() };

  it("saves the changed wish", () => {
    const onSave = vi.fn();
    render(
      <EditPlantWishSheet
        {...sheetProps}
        progress={{ wish: "제주 여행", wishHistory: [] }}
        onSave={onSave}
      />
    );
    fireEvent.change(screen.getByRole("textbox", { name: "이루면 하고 싶은 일" }), {
      target: { value: "가족 여행" },
    });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(onSave).toHaveBeenCalledWith("가족 여행");
  });

  it("lists the wishes newest first with the day each was written (KST)", () => {
    render(
      <EditPlantWishSheet
        {...sheetProps}
        progress={{
          wish: "",
          wishHistory: [
            { wish: "제주 여행", at: null },
            { wish: "가족 여행", at: "2026-11-01T16:00:00.000Z" },
            { wish: "", at: "2026-11-27T16:00:00.000Z" },
          ],
        }}
        onSave={vi.fn()}
      />
    );
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["2026.11.28지웠어요", "2026.11.02가족 여행", "처음제주 여행"]);
  });

  it("has no history for a plant without a wish", () => {
    render(
      <EditPlantWishSheet
        {...sheetProps}
        progress={{ wish: "", wishHistory: [] }}
        onSave={vi.fn()}
      />
    );
    expect(screen.queryByText("고친 이력")).toBeNull();
  });
});

describe("EditPlantGoalSheet", () => {
  const progress = { ...INITIAL_PLANT_PROGRESS, growthStage: 1 as const };

  it("tells the floor and refuses a goal below it", () => {
    const onSave = vi.fn();
    render(
      <EditPlantGoalSheet
        open
        onOpenChange={vi.fn()}
        progress={progress}
        valuation={{ value: 1_000_000, pricesComplete: true }}
        onSave={onSave}
      />
    );
    expect(screen.getByText(/110만원 이상으로 정할 수 있어요/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "목표 금액" }), {
      target: { value: "1,050,000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));
    expect(screen.getByText("목표는 110만원 이상이어야 해요 (지금보다 10% 이상)")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("waits for prices before taking a goal", () => {
    render(
      <EditPlantGoalSheet
        open
        onOpenChange={vi.fn()}
        progress={progress}
        valuation={{ value: 0, pricesComplete: false }}
        onSave={vi.fn()}
      />
    );
    expect(screen.getByText(/시세를 불러오는 중이에요/)).toBeTruthy();
  });
});

describe("plantSeasonSheetText", () => {
  it("plants the first seed", () => {
    expect(plantSeasonSheetText(undefined)).toEqual({ title: "씨앗 심기" });
  });

  it("plants again right after a harvest, naming the harvested wish", () => {
    expect(plantSeasonSheetText("제주 여행")).toEqual({
      title: "다시 씨앗 심기",
      description:
        '"제주 여행" 열매를 바구니에 담았어요. 다음에 키울 식물과 하고 싶은 일을 정해요.',
    });
  });
});

describe("PlantSeasonSheet", () => {
  const seedProps = {
    open: true,
    onOpenChange: vi.fn(),
    title: "씨앗 심기",
    initialKind: "tree" as const,
    initialWish: "",
    progress: INITIAL_PLANT_PROGRESS,
  };

  it("plants a seed of the chosen kind with a goal and a wish", () => {
    const onSave = vi.fn();
    render(
      <PlantSeasonSheet
        {...seedProps}
        valuation={{ value: 1_000_000, pricesComplete: true }}
        onSave={onSave}
      />
    );
    fireEvent.click(screen.getByRole("radio", { name: "고사리" }));
    fireEvent.change(screen.getByRole("textbox", { name: "목표 금액" }), {
      target: { value: "1,100,000" },
    });
    fireEvent.change(screen.getByLabelText("이루면 하고 싶은 일"), {
      target: { value: "부모님과 제주 여행" },
    });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(onSave).toHaveBeenCalledWith({
      plantKind: "fern",
      plantName: "",
      wish: "부모님과 제주 여행",
      goalAmount: 1_100_000,
    });
  });

  it("does not ask for a plant name", () => {
    render(
      <PlantSeasonSheet
        {...seedProps}
        valuation={{ value: 1_000_000, pricesComplete: true }}
        onSave={vi.fn()}
      />
    );
    expect(screen.queryByLabelText("식물 이름")).toBeNull();
  });

  it("needs a goal at or above the floor", () => {
    const onSave = vi.fn();
    render(
      <PlantSeasonSheet
        {...seedProps}
        valuation={{ value: 1_000_000, pricesComplete: true }}
        onSave={onSave}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(screen.getByText("목표 금액을 1원 이상으로 입력해 주세요")).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "목표 금액" }), {
      target: { value: "1,050,000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "심기" }));
    expect(screen.getByText("목표는 110만원 이상이어야 해요 (지금보다 10% 이상)")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });
});
