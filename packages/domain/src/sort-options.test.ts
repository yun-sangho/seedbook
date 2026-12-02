import { describe, expect, it } from "vitest";
import { DEFAULT_REBALANCING_TASK_SORT, isRebalancingTaskSort } from "./sort-options";

describe("DEFAULT_REBALANCING_TASK_SORT", () => {
  it("기본 정렬은 이름 내림차순이다", () => {
    expect(DEFAULT_REBALANCING_TASK_SORT).toBe("nameDesc");
  });
});

describe("isRebalancingTaskSort", () => {
  it("accepts the four sort options", () => {
    for (const value of ["nameDesc", "nameAsc", "evalDesc", "evalAsc"]) {
      expect(isRebalancingTaskSort(value), value).toBe(true);
    }
  });

  it("rejects anything else (removed options, other types)", () => {
    for (const value of ["default", "driftDesc", "tradeDesc", "", null, 1, undefined]) {
      expect(isRebalancingTaskSort(value), String(value)).toBe(false);
    }
  });
});
