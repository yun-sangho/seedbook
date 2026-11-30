import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EditPlantWishSheet } from "./portfolio-plant-card";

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
