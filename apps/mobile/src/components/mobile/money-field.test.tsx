import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MoneyField } from "./money-field";

const footerOf = (container: HTMLElement) => container.querySelector(".seed-field__footer");

describe("MoneyField", () => {
  it("leaves no empty line under the field when there is nothing to read", () => {
    const { container } = render(
      <MoneyField ariaLabel="더 모을 금액" value="" onValueChange={() => {}} unit="manwon" />
    );
    expect(footerOf(container)).toBeNull();
  });

  it("reads a large amount under the field", () => {
    const { container } = render(
      <MoneyField ariaLabel="금액" value="150,000" onValueChange={() => {}} />
    );
    expect(footerOf(container)?.textContent).toContain("15만원");
  });
});
