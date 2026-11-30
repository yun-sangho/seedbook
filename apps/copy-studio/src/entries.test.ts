import type { StudioEntry } from "@seedbook/copy/studio";
import { describe, expect, it } from "vitest";
import { checkDraft, type EntryFilter, filterEntries, pagesOf, sectionsOf } from "./entries";

function entry(partial: Partial<StudioEntry> & { key: string }): StudioEntry {
  return {
    section: partial.key.split("_")[0] ?? "",
    text: "문구",
    committed: partial.text ?? "문구",
    variables: {},
    issues: [],
    usages: [],
    pages: [],
    review: "pending",
    ...partial,
  };
}

const SETTINGS_TAB = { id: "Tabs:settings", path: "/settings", title: "내 정보 탭" };
const BACKUP = { id: "DataBackup", path: "/settings/data", title: "백업" };

const ENTRIES = [
  entry({ key: "common_cancel", text: "취소", review: "approved", pages: [SETTINGS_TAB, BACKUP] }),
  entry({
    key: "settings_menu_title",
    text: "설정",
    committed: "설정 화면",
    pages: [SETTINGS_TAB],
  }),
  entry({
    key: "settings_menu_sign_out",
    pages: [SETTINGS_TAB],
    text: "로그아웃",
    issues: [
      { key: "settings_menu_sign_out", rule: "plain-words", severity: "warning", message: "w" },
    ],
  }),
];

const ALL: EntryFilter = { query: "", section: "all", page: "all", show: "all", review: "all" };

describe("filterEntries", () => {
  it("filters by screen", () => {
    expect(filterEntries(ENTRIES, { ...ALL, page: "DataBackup" }).map((e) => e.key)).toEqual([
      "common_cancel",
    ]);
  });

  it("filters by review status", () => {
    expect(filterEntries(ENTRIES, { ...ALL, review: "approved" }).map((e) => e.key)).toEqual([
      "common_cancel",
    ]);
    expect(filterEntries(ENTRIES, { ...ALL, review: "pending" })).toHaveLength(2);
  });

  it("searches screen names too", () => {
    expect(filterEntries(ENTRIES, { ...ALL, query: "백업" }).map((e) => e.key)).toEqual([
      "common_cancel",
    ]);
  });

  it("searches keys and texts", () => {
    expect(filterEntries(ENTRIES, { ...ALL, query: "취소" })).toHaveLength(1);
    expect(filterEntries(ENTRIES, { ...ALL, query: "MENU" })).toHaveLength(2);
  });

  it("finds a text by what the app shows (filled values, other spacing)", () => {
    const withValue = [
      ...ENTRIES,
      entry({ key: "accounts_linked_count", text: "{n, plural, other {계좌 #개}}를 연결했어요" }),
    ];
    expect(
      filterEntries(withValue, { ...ALL, query: "계좌 3개를  연결" }).map((e) => e.key)
    ).toEqual(["accounts_linked_count"]);
  });

  it("lists texts that contain the words as typed before ones found by filled values", () => {
    const both = [
      entry({ key: "a_by_value", text: "클라우드 {what}" }),
      entry({ key: "b_as_typed", text: "클라우드 저장" }),
    ];
    expect(filterEntries(both, { ...ALL, query: "클라우드 저장" }).map((e) => e.key)).toEqual([
      "b_as_typed",
      "a_by_value",
    ]);
  });

  it("filters by section", () => {
    expect(filterEntries(ENTRIES, { ...ALL, section: "common" }).map((e) => e.key)).toEqual([
      "common_cancel",
    ]);
  });

  it("shows only edited (uncommitted) entries", () => {
    expect(filterEntries(ENTRIES, { ...ALL, show: "edited" }).map((e) => e.key)).toEqual([
      "settings_menu_title",
    ]);
  });

  it("shows only entries with issues", () => {
    expect(filterEntries(ENTRIES, { ...ALL, show: "issues" }).map((e) => e.key)).toEqual([
      "settings_menu_sign_out",
    ]);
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

describe("pagesOf", () => {
  it("lists screens with counts, by path", () => {
    expect(pagesOf(ENTRIES)).toEqual([
      { page: SETTINGS_TAB, count: 3 },
      { page: BACKUP, count: 1 },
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
