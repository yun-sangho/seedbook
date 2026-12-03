import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RebalanceMark } from "./rebalance-mark";

describe("RebalanceMark", () => {
  it("is a warning triangle labelled for screen readers", () => {
    render(<RebalanceMark size={23} />);

    const mark = screen.getByRole("img", { name: "기준 벗어남" });
    expect(mark.querySelector("svg[data-seed-icon]")).toBeTruthy();
    expect(mark.textContent).not.toContain("!");
  });

  it("is the bare icon, without a circle behind it", () => {
    render(<RebalanceMark size={23} />);

    const mark = screen.getByRole("img", { name: "기준 벗어남" });
    expect(mark.className).not.toContain("bg-bg-layer-default");
    expect(mark.className).not.toContain("rounded-full");
    expect(mark.style.width).toBe("23px");
  });
});
