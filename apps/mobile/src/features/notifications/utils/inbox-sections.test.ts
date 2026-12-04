import type { InboxNotification } from "@seedbook/domain/notifications";
import { describe, expect, it } from "vitest";
import { inboxSections } from "./inbox-sections";

const at = (key: string, createdAt: string): InboxNotification => ({
  key,
  kind: "goal",
  title: key,
  body: "",
  portfolioId: null,
  rebalancingId: null,
  url: null,
  createdAt,
  read: false,
});

// 2026-12-04 10:00 KST
const now = new Date("2026-12-04T01:00:00.000Z");

describe("inboxSections", () => {
  it("groups by KST calendar day: today, yesterday, the last 7 days, earlier", () => {
    const sections = inboxSections(
      [
        at("today-morning", "2026-12-03T15:10:00.000Z"), // 12-04 00:10 KST
        at("yesterday-night", "2026-12-03T14:50:00.000Z"), // 12-03 23:50 KST
        at("six-days", "2026-11-28T03:00:00.000Z"),
        at("seven-days", "2026-11-27T03:00:00.000Z"),
      ],
      now
    );

    expect(sections.map((s) => [s.id, s.items.map((i) => i.key)])).toEqual([
      ["today", ["today-morning"]],
      ["yesterday", ["yesterday-night"]],
      ["week", ["six-days"]],
      ["earlier", ["seven-days"]],
    ]);
  });

  it("leaves out empty sections and keeps the given order inside one", () => {
    const sections = inboxSections(
      [at("b", "2026-11-01T00:00:00.000Z"), at("a", "2026-10-01T00:00:00.000Z")],
      now
    );
    expect(sections.map((s) => [s.id, s.items.map((i) => i.key)])).toEqual([
      ["earlier", ["b", "a"]],
    ]);
  });

  it("puts alerts from a clock ahead of this device in today", () => {
    const sections = inboxSections([at("future", "2026-12-05T03:00:00.000Z")], now);
    expect(sections.map((s) => s.id)).toEqual(["today"]);
  });

  it("returns no sections for an empty inbox", () => {
    expect(inboxSections([], now)).toEqual([]);
  });
});
