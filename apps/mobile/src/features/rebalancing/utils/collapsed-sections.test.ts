import { describe, expect, it } from "vitest";
import { toggleCollapsedSection } from "./collapsed-sections";

describe("toggleCollapsedSection", () => {
  it("collapses an expanded section", () => {
    expect(toggleCollapsedSection([], "filled")).toEqual(["filled"]);
  });

  it("expands a collapsed section", () => {
    expect(toggleCollapsedSection(["pending", "filled"], "filled")).toEqual(["pending"]);
  });
});
