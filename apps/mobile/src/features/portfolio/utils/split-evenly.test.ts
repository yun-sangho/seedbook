import { describe, expect, it } from "vitest";
import { splitEvenly } from "./split-evenly";

describe("splitEvenly", () => {
  it("returns nothing for no stocks", () => {
    expect(splitEvenly(0)).toEqual([]);
  });

  it("gives 100% to a single stock", () => {
    expect(splitEvenly(1)).toEqual([100]);
  });

  it("splits evenly when 100 divides cleanly", () => {
    expect(splitEvenly(4)).toEqual([25, 25, 25, 25]);
  });

  it("rounds to 0.1% and spreads the leftover 0.1%s from the first stock so the total is 100", () => {
    expect(splitEvenly(3)).toEqual([33.4, 33.3, 33.3]);
    expect(splitEvenly(7)).toEqual([14.3, 14.3, 14.3, 14.3, 14.3, 14.3, 14.2]);
  });

  it("always adds up to 100.0", () => {
    for (let n = 1; n <= 30; n++) {
      const total = splitEvenly(n).reduce((sum, p) => sum + p, 0);
      expect(Math.round(total * 10) / 10).toBe(100);
    }
  });
});
