import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioSettingsSheet } from "./portfolio-edit-sheets";

const portfolio = { id: "p1", name: "안정형" } as PortfolioItem;

function renderSheet(onRename = vi.fn()) {
  render(
    <PortfolioSettingsSheet
      open
      onOpenChange={() => {}}
      portfolio={portfolio}
      onRename={onRename}
      onDelete={() => {}}
    />
  );
  return onRename;
}

const save = () => screen.getByRole("button", { name: "저장" }) as HTMLButtonElement;
const nameField = () => screen.getByRole("textbox", { name: "포트폴리오 이름" });

describe("PortfolioSettingsSheet", () => {
  it("does not save an empty or blank name", () => {
    renderSheet();
    fireEvent.change(nameField(), { target: { value: "" } });
    expect(save().disabled).toBe(true);
    fireEvent.change(nameField(), { target: { value: "   " } });
    expect(save().disabled).toBe(true);
  });

  it("saves the name without surrounding spaces", () => {
    const onRename = renderSheet();
    fireEvent.change(nameField(), { target: { value: "  노후 준비 " } });
    fireEvent.click(save());
    expect(onRename).toHaveBeenCalledWith("노후 준비");
  });
});
