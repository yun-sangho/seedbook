import { describe, expect, it, vi } from "vitest";
import { goBack, guardLeave, setLeaveGuard } from "./stack-control";

describe("leave guard", () => {
  it("lets the screen ask before closing — back stops when the guard asked", () => {
    const ask = vi.fn(() => true);
    const remove = setLeaveGuard(ask);
    expect(goBack()).toBe(true);
    expect(ask).toHaveBeenCalledOnce();
    remove();
  });

  it("closes as usual when the guard has nothing to ask or is removed", () => {
    const remove = setLeaveGuard(() => false);
    expect(guardLeave()).toBe(false);
    remove();
    const ask = vi.fn(() => true);
    setLeaveGuard(ask)();
    expect(guardLeave()).toBe(false);
    expect(ask).not.toHaveBeenCalled();
  });
});
