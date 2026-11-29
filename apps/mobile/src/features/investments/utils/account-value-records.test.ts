import { describe, expect, it } from "vitest";
import type { AccountValueSnapshot } from "./account-value-history";
import { latestFirst } from "./account-value-records";

const snapshot = (date: string): AccountValueSnapshot =>
  ({ accountId: "a1", date, totalValue: 1 }) as AccountValueSnapshot;

describe("latestFirst", () => {
  it("puts the latest day first", () => {
    expect(
      latestFirst([snapshot("2026-11-26"), snapshot("2026-11-28"), snapshot("2026-11-27")]).map(
        (s) => s.date
      )
    ).toEqual(["2026-11-28", "2026-11-27", "2026-11-26"]);
  });
});
