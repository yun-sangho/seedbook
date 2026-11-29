import { describe, expect, it } from "vitest";
import {
  isOnTopScreen,
  isStudioOrigin,
  parseStudioMessage,
  showsRendered,
  visibleKeys,
} from "./copy-preview";

describe("parseStudioMessage", () => {
  it("reads a show message", () => {
    expect(
      parseStudioMessage({ source: "seedbook-copy-studio", type: "show", key: "a_b_c", text: "x" })
    ).toEqual({ type: "show", key: "a_b_c", text: "x" });
  });

  it("reads a clear message", () => {
    expect(parseStudioMessage({ source: "seedbook-copy-studio", type: "clear" })).toEqual({
      type: "clear",
    });
  });

  it("ignores other messages", () => {
    expect(parseStudioMessage({ type: "show", key: "a", text: "x" })).toBeNull();
    expect(parseStudioMessage({ source: "seedbook-copy-studio", type: "show", key: 1 })).toBeNull();
    expect(parseStudioMessage("hello")).toBeNull();
  });
});

describe("isStudioOrigin", () => {
  it("accepts local dev servers only", () => {
    expect(isStudioOrigin("http://localhost:4013")).toBe(true);
    expect(isStudioOrigin("http://127.0.0.1:4023")).toBe(true);
    expect(isStudioOrigin("https://seedbook.boogie.ing")).toBe(false);
    expect(isStudioOrigin("http://localhost.evil.test")).toBe(false);
  });
});

describe("showsRendered (is this text on screen)", () => {
  it("matches a text node that is exactly the rendered copy", () => {
    expect(showsRendered("  백업  ", "백업")).toBe(true);
  });

  it("does not match a short copy inside a longer text", () => {
    expect(showsRendered("앱처럼 전체 화면으로", "앱")).toBe(false);
  });

  it("matches a longer copy inside a longer text", () => {
    expect(showsRendered("안내: 데이터를 불러왔어요 (방금)", "데이터를 불러왔어요")).toBe(true);
  });
});

describe("visibleKeys", () => {
  it("lists keys whose rendered copy is on screen, in screen order", () => {
    const rendered = new Map([
      ["settings_menu_backup_title", new Set(["백업"])],
      ["settings_menu_title", new Set(["설정"])],
      ["common_cancel", new Set(["취소"])],
    ]);

    expect(visibleKeys(rendered, ["설정", "알림", "백업"])).toEqual([
      "settings_menu_title",
      "settings_menu_backup_title",
    ]);
  });
});

describe("isOnTopScreen", () => {
  function screen(top: boolean, text: string) {
    const root = document.createElement("div");
    root.setAttribute("data-transition-state", "enter-done");
    if (top) root.setAttribute("data-activity-is-top", "");
    const label = document.createElement("span");
    label.textContent = text;
    root.append(label);
    document.body.append(root);
    return label;
  }

  it("counts the top screen and skips the screens under it", () => {
    const under = screen(false, "설정");
    const top = screen(true, "백업");

    expect(isOnTopScreen(top)).toBe(true);
    expect(isOnTopScreen(under)).toBe(false);
  });

  it("counts things outside any screen (dialogs on the page)", () => {
    const dialog = document.createElement("p");
    document.body.append(dialog);

    expect(isOnTopScreen(dialog)).toBe(true);
  });
});
