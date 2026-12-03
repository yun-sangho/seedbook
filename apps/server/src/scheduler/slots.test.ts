import { describe, expect, it } from "vitest";
import { dueSlots, dueToday, isClock, jobCron, kstClock, slotDate, slotKey } from "./slots";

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

describe("jobCron", () => {
  it("runs at the given minute and hour on weekdays by default", () => {
    expect(jobCron({ at: "16:30" })).toBe("30 16 * * 1-5");
    expect(jobCron({ at: "06:00" })).toBe("0 6 * * 1-5");
  });

  it("runs every day for a daily job", () => {
    expect(jobCron({ at: "23:59", days: "daily" })).toBe("59 23 * * *");
  });

  it("rejects a time that is not HH:MM", () => {
    expect(() => jobCron({ at: "6:00" })).toThrow();
  });
});

describe("slotDate", () => {
  it("reads the KST day of a slot", () => {
    expect(slotDate("2026-12-01 23:59")).toBe("2026-12-01");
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

  it("returns a daily job on weekends too", () => {
    const jobs = [...JOBS, { name: "value-records", at: "12:00", days: "daily" as const }];
    expect(dueToday(jobs, SATURDAY_1700_KST).map((job) => job.name)).toEqual(["value-records"]);
  });
});

describe("dueSlots", () => {
  const DAILY = { name: "value-records", at: "23:59", days: "daily" as const };

  it("includes yesterday's slot of a daily job, so a late-night slot missed by a restart still runs", () => {
    // 2026-12-02 (수) 00:10 KST — 어제 23:59 를 놓쳤다.
    const justAfterMidnight = new Date("2026-12-01T15:10:00.000Z");
    expect(dueSlots([...JOBS, DAILY], justAfterMidnight)).toEqual([
      { job: DAILY, slot: "2026-12-01 23:59" },
    ]);
  });

  it("puts yesterday's slot before today's past slots", () => {
    const jobs = [...JOBS, DAILY];
    expect(dueSlots(jobs, TUESDAY_1700_KST).map(({ job, slot }) => `${job.name} ${slot}`)).toEqual([
      "value-records 2026-11-30 23:59",
      "stock-list 2026-12-01 06:00",
      "daily-close 2026-12-01 16:30",
    ]);
  });

  it("includes yesterday's daily slot on a weekend morning", () => {
    // 2026-12-06 (일) 09:00 KST.
    const sundayMorning = new Date("2026-12-06T00:00:00.000Z");
    expect(dueSlots([...JOBS, DAILY], sundayMorning).map(({ slot }) => slot)).toEqual([
      "2026-12-05 23:59",
    ]);
  });

  it("does not look back a day for weekday jobs", () => {
    expect(dueSlots(JOBS, TUESDAY_0559_KST)).toEqual([]);
  });
});
