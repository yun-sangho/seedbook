import { m } from "@seedbook/domain/copy";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { START_AGREEMENTS, StartRebalancingSheet } from "./start-rebalancing-sheet";

const AGREEMENTS = START_AGREEMENTS.map(({ text }) => text());

function renderSheet() {
  const onStart = vi.fn();
  render(<StartRebalancingSheet open onOpenChange={vi.fn()} onStart={onStart} />);
  const start = () => screen.getByRole("button", { name: m.rebalancing_start_confirm() });
  return { onStart, start };
}

describe("StartRebalancingSheet", () => {
  it("cannot start before agreeing", () => {
    const { start } = renderSheet();

    expect(start()).toHaveProperty("disabled", true);
  });

  it("still cannot start with only some agreements checked", () => {
    const { start } = renderSheet();

    fireEvent.click(screen.getByLabelText(AGREEMENTS[0] ?? ""));
    fireEvent.click(screen.getByLabelText(AGREEMENTS[1] ?? ""));

    expect(start()).toHaveProperty("disabled", true);
  });

  it("starts once every agreement is checked one by one", () => {
    const { start, onStart } = renderSheet();

    for (const text of AGREEMENTS) fireEvent.click(screen.getByLabelText(text));
    fireEvent.click(start());

    expect(onStart).toHaveBeenCalledOnce();
  });

  it("checks every agreement with 모두 동의", () => {
    const { start } = renderSheet();

    fireEvent.click(screen.getByLabelText(m.rebalancing_start_agree_all()));

    expect(start()).toHaveProperty("disabled", false);
    for (const text of AGREEMENTS) {
      expect(screen.getByLabelText(text)).toHaveProperty("checked", true);
    }
  });
});
