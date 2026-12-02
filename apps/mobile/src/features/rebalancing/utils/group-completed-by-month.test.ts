import { describe, expect, it } from "vitest";
import { sessionFixture } from "../testing/fixtures";
import type { RebalancingSession } from "../types/types";
import { groupCompletedByMonth } from "./group-completed-by-month";

function session(id: string, endedAt: string): RebalancingSession {
  return sessionFixture({ id, status: "completed", startedAt: endedAt, endedAt });
}

describe("groupCompletedByMonth", () => {
  it("groups records by the local month they were completed, keeping their order", () => {
    const a = session("a", "2026-11-20T03:00:00Z");
    const b = session("b", "2026-11-01T03:00:00Z");
    const c = session("c", "2026-09-17T03:00:00Z");
    expect(groupCompletedByMonth([a, b, c])).toEqual([
      { year: 2026, month: 11, sessions: [a, b] },
      { year: 2026, month: 9, sessions: [c] },
    ]);
  });

  it("returns no groups for no records", () => {
    expect(groupCompletedByMonth([])).toEqual([]);
  });
});
