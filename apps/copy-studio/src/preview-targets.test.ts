import { describe, expect, it } from "vitest";
import { previewTargets } from "./preview-targets";

describe("previewTargets", () => {
  it("opens screens whose address needs nothing chosen", () => {
    expect(
      previewTargets([
        { id: "DataBackup", path: "/settings/data", title: "백업" },
        { id: "Tabs:settings", path: "/settings", title: "내 정보 탭" },
      ]).map((t) => t.path)
    ).toEqual(["/settings/data", "/settings"]);
  });

  it("skips screens that need an id, and server text", () => {
    expect(
      previewTargets([
        { id: "AccountDetail", path: "/accounts/:id", title: "계좌" },
        { id: "Terms", path: "/settings/terms(/:version)", title: "약관" },
        { id: "shared", path: null, title: "공용" },
        { id: "site", path: "/", title: "소개 사이트" },
      ])
    ).toEqual([]);
  });

  it("shows tab-wide copy on the home tab", () => {
    expect(previewTargets([{ id: "Tabs", path: null, title: "모든 탭" }])).toEqual([
      { id: "Tabs", title: "모든 탭", path: "/home" },
    ]);
  });
});
