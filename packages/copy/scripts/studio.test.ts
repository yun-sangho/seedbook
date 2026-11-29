import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCopyStudio } from "./studio";

const CATALOG = "packages/copy/messages/ko.json";

let root = "";

function git(...args: string[]) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}

function writeCatalog(catalog: Record<string, string>) {
  fs.writeFileSync(join(root, CATALOG), `${JSON.stringify(catalog, null, 2)}\n`);
}

function readCatalog(): Record<string, string> {
  return JSON.parse(fs.readFileSync(join(root, CATALOG), "utf8"));
}

function commit(message: string) {
  git("add", "-A");
  git("commit", "-q", "-m", message);
}

function studio() {
  const regenerate = vi.fn();
  return {
    regenerate,
    studio: createCopyStudio({ repoRoot: root, scanRoots: ["src"], regenerate }),
  };
}

beforeEach(() => {
  root = fs.mkdtempSync(join(tmpdir(), "copy-studio-"));
  fs.mkdirSync(join(root, "packages/copy/messages"), { recursive: true });
  fs.mkdirSync(join(root, "src/settings"), { recursive: true });
  git("init", "-q");
  git("config", "user.email", "studio@test.invalid");
  git("config", "user.name", "studio test");
  writeCatalog({
    common_cancel: "취소",
    notify_repeat_every_days: "{days}일마다",
    settings_menu_title: "설정",
  });
  fs.writeFileSync(
    join(root, "src/settings/menu.tsx"),
    "const a = m.settings_menu_title();\nconst b = m.common_cancel();\n"
  );
  fs.writeFileSync(join(root, "src/settings/other.test.tsx"), "m.common_cancel();\n");
  commit("first");
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

describe("copy studio: list", () => {
  it("lists every key with its section, text and variables", () => {
    const entry = studio()
      .studio.list()
      .find((e) => e.key === "notify_repeat_every_days");

    expect(entry).toMatchObject({
      section: "notify",
      text: "{days}일마다",
      committed: "{days}일마다",
      variables: { days: "value" },
    });
  });

  it("finds where code uses the key (not tests)", () => {
    const entry = studio()
      .studio.list()
      .find((e) => e.key === "common_cancel");

    expect(entry?.usages).toEqual([{ file: "src/settings/menu.tsx", line: 2, pages: [] }]);
  });

  it("counts a key passed as a function (m.key without a call)", () => {
    fs.writeFileSync(
      join(root, "src/settings/labels.ts"),
      "export const L = { a: m.settings_menu_title };\n"
    );

    const entry = studio()
      .studio.list()
      .find((e) => e.key === "settings_menu_title");

    expect(entry?.usages.map((u) => u.file)).toContain("src/settings/labels.ts");
  });

  it("shows the committed text next to an uncommitted edit", () => {
    writeCatalog({ ...readCatalog(), common_cancel: "그만두기" });

    const entry = studio()
      .studio.list()
      .find((e) => e.key === "common_cancel");

    expect(entry).toMatchObject({ text: "그만두기", committed: "취소" });
  });

  it("reports rule issues", () => {
    writeCatalog({ ...readCatalog(), settings_menu_title: "시드북 설정" });

    const entry = studio()
      .studio.list()
      .find((e) => e.key === "settings_menu_title");

    expect(entry?.issues.map((issue) => issue.rule)).toEqual(["brand"]);
  });
});

describe("copy studio: save", () => {
  it("writes the catalog in its own format and regenerates", () => {
    const { studio: s, regenerate } = studio();

    const result = s.save("settings_menu_title", "설정 화면");

    expect(result.ok).toBe(true);
    expect(readCatalog().settings_menu_title).toBe("설정 화면");
    expect(Object.keys(readCatalog())).toEqual([
      "common_cancel",
      "notify_repeat_every_days",
      "settings_menu_title",
    ]);
    expect(git("diff", "--stat")).toContain("1 insertion(+), 1 deletion(-)");
    expect(regenerate).toHaveBeenCalledTimes(1);
  });

  it("rejects a variable the code does not pass", () => {
    const { studio: s, regenerate } = studio();

    const result = s.save("notify_repeat_every_days", "{count}일마다");

    expect(result).toEqual({ ok: false, problems: ["기본 문구에 없는 매개변수 {count}"] });
    expect(readCatalog().notify_repeat_every_days).toBe("{days}일마다");
    expect(regenerate).not.toHaveBeenCalled();
  });

  it("rejects dropping a variable the code passes", () => {
    expect(studio().studio.save("notify_repeat_every_days", "자주")).toEqual({
      ok: false,
      problems: ["매개변수 {days} 가 빠졌다"],
    });
  });

  it("rejects a text that breaks an error rule", () => {
    const result = studio().studio.save("settings_menu_title", "이 종목을 사세요");

    expect(result.ok).toBe(false);
    expect(result.ok ? [] : result.problems).toEqual(["투자 조언처럼 읽힌다 (사세요·파세요)"]);
  });

  it("saves a text with only warnings", () => {
    expect(studio().studio.save("settings_menu_title", "이격 설정").ok).toBe(true);
  });

  it("rejects an unknown key", () => {
    expect(studio().studio.save("settings_missing_title", "x")).toEqual({
      ok: false,
      problems: ["모르는 키"],
    });
  });

  it("does not touch the catalog when the text is the same", () => {
    const { studio: s, regenerate } = studio();

    expect(s.save("common_cancel", "취소").ok).toBe(true);
    expect(regenerate).not.toHaveBeenCalled();
  });
});

describe("copy studio: review", () => {
  function reviewFile(): Record<string, string> {
    const path = join(root, "packages/copy/review.json");
    return fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, "utf8")) : {};
  }

  function status(s: ReturnType<typeof studio>["studio"], key: string) {
    return s.list().find((e) => e.key === key)?.review;
  }

  it("starts every key as not reviewed", () => {
    expect(status(studio().studio, "common_cancel")).toBe("pending");
  });

  it("marks a key reviewed with the text it had", () => {
    const { studio: s } = studio();

    expect(s.setReviewed("common_cancel", true).ok).toBe(true);

    expect(status(s, "common_cancel")).toBe("approved");
    expect(reviewFile()).toEqual({ common_cancel: "취소" });
  });

  it("goes back to not reviewed when the text changes outside the studio", () => {
    const { studio: s } = studio();
    s.setReviewed("common_cancel", true);
    writeCatalog({ ...readCatalog(), common_cancel: "그만" });

    expect(status(s, "common_cancel")).toBe("pending");
  });

  it("counts a text saved in the studio as reviewed", () => {
    const { studio: s } = studio();

    s.save("settings_menu_title", "설정 화면");

    expect(status(s, "settings_menu_title")).toBe("approved");
  });

  it("can take the review back", () => {
    const { studio: s } = studio();
    s.setReviewed("common_cancel", true);

    s.setReviewed("common_cancel", false);

    expect(status(s, "common_cancel")).toBe("pending");
    expect(reviewFile()).toEqual({});
  });

  it("rejects an unknown key", () => {
    expect(studio().studio.setReviewed("settings_missing_title", true)).toEqual({
      ok: false,
      problems: ["모르는 키"],
    });
  });
});

describe("copy studio: history", () => {
  it("lists the texts the key had in commits, newest first, plus the uncommitted one", () => {
    writeCatalog({ ...readCatalog(), common_cancel: "그만" });
    commit("second");
    writeCatalog({ ...readCatalog(), settings_menu_title: "설정!" });
    commit("third (other key)");
    writeCatalog({ ...readCatalog(), common_cancel: "그만두기" });

    const history = studio().studio.history("common_cancel");

    expect(history.map((h) => [h.subject, h.text])).toEqual([
      [null, "그만두기"],
      ["second", "그만"],
      ["first", "취소"],
    ]);
    expect(history[1]?.commit).toMatch(/^[0-9a-f]{40}$/);
  });
});
