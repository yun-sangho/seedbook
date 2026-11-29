import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DevTools } from "./dev-tools";

describe("DevTools", () => {
  it("draws nothing outside the dev build (tests and production)", () => {
    const { container } = render(<DevTools />);
    expect(container).toBeEmptyDOMElement();
  });
});
