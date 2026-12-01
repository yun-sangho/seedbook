import { describe, expect, it } from "vitest";
import { dueToday, isClock, kstClock, slotKey, weekdayCron } from "./slots";

// 2026-12-01 은 화요일.
const TUESDAY_1700_KST = new Date("2026-12-01T08:00:00.000Z");
const TUESDAY_0559_KST = new Date("2026-11-30T20:59:00.000Z");
const SATURDAY_1700_KST = new Date("2026-12-05T08:00:00.000Z");

const JOBS = [
  { name: "daily-close", at: "16:30" },
  { name: "stock-list", at: "06:00" },
];

describe("kstClock", () => {
  it("reads the KST wall clock, across the UTC date line", () => {
    expect(kstClock(TUESDAY_0559_KST)).toBe("05:59");
  });
});

describe("slotKey", () => {
  it("names the KST day and the job time", () => {
    expect(slotKey(TUESDAY_0559_KST, "06:00")).toBe("2026-12-01 06:00");
  });
});

describe("weekdayCron", () => {
  it("runs at the given minute and hour on weekdays", () => {
    expect(weekdayCron("16:30")).toBe("30 16 * * 1-5");
    expect(weekdayCron("06:00")).toBe("0 6 * * 1-5");
  });

  it("rejects a time that is not HH:MM", () => {
    expect(() => weekdayCron("6:00")).toThrow();
  });
});

describe("isClock", () => {
  it("accepts 24-hour HH:MM only", () => {
    expect(isClock("00:00")).toBe(true);
    expect(isClock("23:59")).toBe(true);
    expect(isClock("24:00")).toBe(false);
    expect(isClock("9:05")).toBe(false);
  });
});

describe("dueToday", () => {
  it("returns the jobs whose time has passed today, earliest first", () => {
    expect(dueToday(JOBS, TUESDAY_1700_KST).map((job) => job.name)).toEqual([
      "stock-list",
      "daily-close",
    ]);
  });

  it("returns nothing before the first job time", () => {
    expect(dueToday(JOBS, TUESDAY_0559_KST)).toEqual([]);
  });

  it("returns nothing on weekends", () => {
    expect(dueToday(JOBS, SATURDAY_1700_KST)).toEqual([]);
  });
});
