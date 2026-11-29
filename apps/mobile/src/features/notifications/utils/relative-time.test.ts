import { describe, expect, it } from "vitest";
import { relativeTimeLabel } from "./relative-time";

const NOW = new Date("2026-11-29T03:00:00.000Z"); // 12:00 KST

describe("relativeTimeLabel", () => {
  it("says 방금 within a minute", () => {
    expect(relativeTimeLabel("2026-11-29T02:59:30.000Z", NOW)).toBe("방금");
  });

  it("counts minutes and hours on the same day", () => {
    expect(relativeTimeLabel("2026-11-29T02:15:00.000Z", NOW)).toBe("45분 전");
    expect(relativeTimeLabel("2026-11-28T22:00:00.000Z", NOW)).toBe("5시간 전");
  });

  it("counts days for the last week", () => {
    expect(relativeTimeLabel("2026-11-27T07:50:00.000Z", NOW)).toBe("1일 전");
    expect(relativeTimeLabel("2026-11-22T07:50:00.000Z", NOW)).toBe("6일 전");
  });

  it("shows the KST date after a week", () => {
    expect(relativeTimeLabel("2026-11-20T16:00:00.000Z", NOW)).toBe("11월 21일");
  });

  it("does not show the future or broken values as a time", () => {
    expect(relativeTimeLabel("2026-11-29T04:00:00.000Z", NOW)).toBe("방금");
    expect(relativeTimeLabel("not a date", NOW)).toBe("");
  });
});
