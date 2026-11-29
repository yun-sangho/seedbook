import { beforeEach, describe, expect, it } from "vitest";
import {
  bundledCopy,
  checkCopyEdit,
  checkCopyText,
  clearCopyPreview,
  copyText,
  copyVariables,
  formatCopy,
  getCopyLocale,
  getCopyVersion,
  parseCopy,
  registerBundledCopy,
  resetCopyForTests,
  setCopyLocale,
  setCopyPreview,
  setLiveCopy,
  subscribeCopy,
  trackCopyRenders,
} from "./copy-runtime";

describe("formatCopy", () => {
  it("returns plain text as is", () => {
    expect(formatCopy("설정", {}, "ko")).toBe("설정");
  });

  it("fills {name} with the value", () => {
    expect(formatCopy("{days}일마다", { days: 3 }, "ko")).toBe("3일마다");
  });

  it("picks an exact plural branch first", () => {
    const pattern = "{n, plural, =0 {없어요} one {# item} other {# items}}";
    expect(formatCopy(pattern, { n: 0 }, "en")).toBe("없어요");
    expect(formatCopy(pattern, { n: 1 }, "en")).toBe("1 item");
    expect(formatCopy(pattern, { n: 1200 }, "en")).toBe("1,200 items");
  });

  it("uses the locale's plural rules (Korean has only other)", () => {
    expect(formatCopy("{n, plural, one {하나} other {#개}}", { n: 1 }, "ko")).toBe("1개");
  });

  it("picks a select branch, falling back to other", () => {
    const pattern = "{mode, select, cloud {클라우드로} other {이 기기로}} 옮기는 중";
    expect(formatCopy(pattern, { mode: "cloud" }, "ko")).toBe("클라우드로 옮기는 중");
    expect(formatCopy(pattern, { mode: "local" }, "ko")).toBe("이 기기로 옮기는 중");
  });

  it("nests arguments inside branches", () => {
    const pattern = "{n, plural, other {{name}의 #개}}";
    expect(formatCopy(pattern, { n: 2, name: "안정형" }, "ko")).toBe("안정형의 2개");
  });

  it("keeps a lone apostrophe as text", () => {
    expect(formatCopy("'홈 화면에 추가'를 눌러주세요", {}, "ko")).toBe(
      "'홈 화면에 추가'를 눌러주세요"
    );
  });

  it("quotes braces with apostrophes and turns '' into '", () => {
    expect(formatCopy("'{name}' 그대로, it''s", {}, "en")).toBe("{name} 그대로, it's");
  });

  it("keeps # as text outside plural", () => {
    expect(formatCopy("#1 순위", {}, "ko")).toBe("#1 순위");
  });
});

describe("parseCopy", () => {
  it.each([
    ["{name", "닫히지 않은 {"],
    ["text }", "짝이 없는 }"],
    ["{n, plural, one {x}}", "other"],
    ["{n, plural, other x}", "{"],
    ["{n, date, other {x}}", "plural·select"],
    ["{}", "이름"],
  ])("rejects %j", (pattern, message) => {
    expect(() => parseCopy(pattern)).toThrow(message);
  });
});

describe("copyVariables", () => {
  it("lists every argument with its kind", () => {
    expect(
      copyVariables("{name} {n, plural, other {# {unit}}} {m, select, a {x} other {y}}")
    ).toEqual({ name: "value", n: "plural", unit: "value", m: "select" });
  });
});

describe("copy tables", () => {
  beforeEach(() => {
    resetCopyForTests();
    registerBundledCopy("ko", {
      common_cancel: "취소",
      notify_repeat_every_days: "{days}일마다",
    });
  });

  it("reads the bundled base text", () => {
    expect(copyText("common_cancel")).toBe("취소");
    expect(copyText("notify_repeat_every_days", { days: 7 })).toBe("7일마다");
  });

  it("prefers a live (server) text over the bundled one", () => {
    setLiveCopy("ko", { common_cancel: "그만두기" });
    expect(copyText("common_cancel")).toBe("그만두기");
  });

  it("drops live texts for unknown keys, bad syntax or unknown variables", () => {
    const result = setLiveCopy("ko", {
      common_cancel: "닫기 {",
      notify_repeat_every_days: "{count}일마다",
      unknown_key_x: "x",
    });
    expect(result.rejected.map((r) => r.key).sort()).toEqual([
      "common_cancel",
      "notify_repeat_every_days",
      "unknown_key_x",
    ]);
    expect(copyText("common_cancel")).toBe("취소");
    expect(copyText("notify_repeat_every_days", { days: 3 })).toBe("3일마다");
  });

  it("accepts a live text that uses fewer variables", () => {
    expect(setLiveCopy("ko", { notify_repeat_every_days: "자주" }).rejected).toEqual([]);
    expect(copyText("notify_repeat_every_days", { days: 3 })).toBe("자주");
  });

  it("falls back from another locale to the base locale", () => {
    registerBundledCopy("en", { common_cancel: "Cancel" });
    setCopyLocale("en");
    expect(getCopyLocale()).toBe("en");
    expect(copyText("common_cancel")).toBe("Cancel");
    expect(copyText("notify_repeat_every_days", { days: 3 })).toBe("3일마다");
  });

  it("uses a per-call locale (server, one message per user)", () => {
    registerBundledCopy("en", { common_cancel: "Cancel" });
    expect(copyText("common_cancel", undefined, { locale: "en" })).toBe("Cancel");
    expect(copyText("common_cancel")).toBe("취소");
  });

  it("tells subscribers when texts or the locale change", () => {
    const seen: number[] = [];
    const unsubscribe = subscribeCopy(() => seen.push(getCopyVersion()));
    setLiveCopy("ko", { common_cancel: "그만두기" });
    setCopyLocale("en");
    unsubscribe();
    setCopyLocale("ko");
    expect(seen).toHaveLength(2);
  });

  it("returns the key when no table has it", () => {
    expect(copyText("missing_key_x")).toBe("missing_key_x");
  });
});

describe("checkCopyText", () => {
  beforeEach(() => {
    resetCopyForTests();
    registerBundledCopy("ko", { notify_repeat_every_days: "{days}일마다" });
  });

  it("accepts a text with the same variables", () => {
    expect(checkCopyText("notify_repeat_every_days", "{days}일에 한 번")).toBeNull();
  });

  it("rejects an unknown key", () => {
    expect(checkCopyText("missing_key_x", "x")).toBe("모르는 키");
  });

  it("rejects a variable the base text does not have", () => {
    expect(checkCopyText("notify_repeat_every_days", "{count}일마다")).toBe(
      "기본 문구에 없는 매개변수 {count}"
    );
  });
});

describe("checkCopyEdit (the catalog itself — code passes exactly the declared variables)", () => {
  it("accepts the same variables in other words", () => {
    expect(checkCopyEdit("{days}일마다", "{days}일에 한 번")).toBeNull();
  });

  it("rejects a variable the declared text does not have", () => {
    expect(checkCopyEdit("{days}일마다", "{count}일마다")).toBe(
      "기본 문구에 없는 매개변수 {count}"
    );
  });

  it("rejects dropping a declared variable (the generated signature would change)", () => {
    expect(checkCopyEdit("{days}일마다", "자주")).toBe("매개변수 {days} 가 빠졌다");
  });

  it("rejects changing a variable's kind", () => {
    expect(checkCopyEdit("{n}개", "{n, plural, other {#개}}")).toBe("{n} 의 종류가 바뀌었다");
  });

  it("rejects broken syntax", () => {
    expect(checkCopyEdit("취소", "취소 {x")).toMatch(/닫히지 않은/);
  });
});

describe("bundledCopy", () => {
  beforeEach(() => resetCopyForTests());

  it("returns only the bundled texts, not the live ones", () => {
    registerBundledCopy("ko", { common_cancel: "취소" });
    setLiveCopy("ko", { common_cancel: "그만두기" });
    expect(bundledCopy("ko")).toEqual({ common_cancel: "취소" });
  });

  it("returns null for a locale without a bundle", () => {
    expect(bundledCopy("en")).toBeNull();
  });
});

describe("copy preview (copy studio, dev)", () => {
  beforeEach(() => {
    resetCopyForTests();
    registerBundledCopy("ko", { common_cancel: "취소", notify_repeat_every_days: "{days}일마다" });
  });

  it("shows a previewed text over the live and bundled ones", () => {
    setLiveCopy("ko", { common_cancel: "그만" });

    expect(setCopyPreview("common_cancel", "그만두기")).toBeNull();

    expect(copyText("common_cancel")).toBe("그만두기");
  });

  it("rejects a preview the app could not show and keeps the text", () => {
    expect(setCopyPreview("notify_repeat_every_days", "{n}일마다")).toBe(
      "기본 문구에 없는 매개변수 {n}"
    );
    expect(copyText("notify_repeat_every_days", { days: 2 })).toBe("2일마다");
  });

  it("goes back to the normal text when cleared", () => {
    setCopyPreview("common_cancel", "그만두기");

    clearCopyPreview();

    expect(copyText("common_cancel")).toBe("취소");
  });

  it("tells subscribers so screens re-render", () => {
    const seen: number[] = [];
    subscribeCopy(() => seen.push(getCopyVersion()));

    setCopyPreview("common_cancel", "그만두기");
    clearCopyPreview();

    expect(seen).toHaveLength(2);
  });
});

describe("trackCopyRenders (copy studio, dev)", () => {
  beforeEach(() => {
    resetCopyForTests();
    registerBundledCopy("ko", { notify_repeat_every_days: "{days}일마다" });
  });

  it("reports each key with the text it rendered", () => {
    const seen: [string, string][] = [];
    trackCopyRenders((key, text) => seen.push([key, text]));

    copyText("notify_repeat_every_days", { days: 3 });

    expect(seen).toEqual([["notify_repeat_every_days", "3일마다"]]);
  });

  it("stops reporting when cleared", () => {
    const seen: string[] = [];
    trackCopyRenders((key) => seen.push(key));
    trackCopyRenders(null);

    copyText("notify_repeat_every_days", { days: 3 });

    expect(seen).toEqual([]);
  });
});
