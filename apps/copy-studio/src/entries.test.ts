import type { StudioEntry } from "@seedbook/copy/studio";
import { describe, expect, it } from "vitest";
import { checkDraft, filterEntries, sectionsOf } from "./entries";

function entry(partial: Partial<StudioEntry> & { key: string }): StudioEntry {
  return {
    section: partial.key.split("_")[0] ?? "",
    text: "문구",
    committed: partial.text ?? "문구",
    variables: {},
    issues: [],
    usages: [],
    ...partial,
  };
}

const ENTRIES = [
  entry({ key: "common_cancel", text: "취소" }),
  entry({ key: "settings_menu_title", text: "설정", committed: "설정 화면" }),
  entry({
    key: "settings_menu_sign_out",
    text: "로그아웃",
    issues: [
      { key: "settings_menu_sign_out", rule: "plain-words", severity: "warning", message: "w" },
    ],
  }),
];

describe("filterEntries", () => {
  it("searches keys and texts", () => {
    expect(filterEntries(ENTRIES, { query: "취소", section: "all", show: "all" })).toHaveLength(1);
    expect(filterEntries(ENTRIES, { query: "MENU", section: "all", show: "all" })).toHaveLength(2);
  });

  it("filters by section", () => {
    expect(
      filterEntries(ENTRIES, { query: "", section: "common", show: "all" }).map((e) => e.key)
    ).toEqual(["common_cancel"]);
  });

  it("shows only edited (uncommitted) entries", () => {
    expect(
      filterEntries(ENTRIES, { query: "", section: "all", show: "edited" }).map((e) => e.key)
    ).toEqual(["settings_menu_title"]);
  });

  it("shows only entries with issues", () => {
    expect(
      filterEntries(ENTRIES, { query: "", section: "all", show: "issues" }).map((e) => e.key)
    ).toEqual(["settings_menu_sign_out"]);
  });
});

describe("sectionsOf", () => {
  it("lists sections in catalog order with counts", () => {
    expect(sectionsOf(ENTRIES)).toEqual([
      { section: "common", count: 1 },
      { section: "settings", count: 2 },
    ]);
  });
});

describe("checkDraft", () => {
  it("blocks a variable the code does not pass", () => {
    expect(checkDraft("notify_repeat_every_days", "{days}일마다", "{n}일마다").errors).toEqual([
      "기본 문구에 없는 매개변수 {n}",
    ]);
  });

  it("blocks error rules and keeps warnings apart", () => {
    const result = checkDraft("settings_menu_title", "설정", "시드북 이격");
    expect(result.errors).toEqual(["서비스 이름은 씨드북으로 쓴다"]);
    expect(result.warnings).toHaveLength(1);
  });

  it("passes a clean draft", () => {
    expect(checkDraft("settings_menu_title", "설정", "설정 화면")).toEqual({
      errors: [],
      warnings: [],
    });
  });
});
