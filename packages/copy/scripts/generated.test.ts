import fs from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  baseSource,
  buildOutputs,
  catalogProblems,
  existingLocaleFiles,
  localeSource,
  REPO_ROOT,
  readCatalogs,
} from "./catalog";
import { SCAN_ROOTS } from "./hardcoded-copy";

function filesUnder(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : filesUnder(path);
    return [path];
  });
}

describe("generated copy files", () => {
  it("match messages/*.json (pnpm --filter @seedbook/copy generate)", () => {
    const outputs = buildOutputs();
    const stale = [...outputs]
      .filter(
        ([path, content]) => !fs.existsSync(path) || fs.readFileSync(path, "utf8") !== content
      )
      .map(([path]) => relative(REPO_ROOT, path));
    const extra = existingLocaleFiles()
      .filter((path) => !outputs.has(path))
      .map((path) => relative(REPO_ROOT, path));
    expect({ stale, extra }).toEqual({ stale: [], extra: [] });
  });
});

describe("catalogProblems", () => {
  it("accepts the repo catalogs", () => {
    expect(catalogProblems(readCatalogs())).toEqual([]);
  });

  it("rejects broken syntax in the base locale", () => {
    expect(catalogProblems({ ko: { common_x_title: "{n, plural, one {x}}" } })).toHaveLength(1);
  });

  it("rejects keys another locale adds", () => {
    expect(catalogProblems({ ko: {}, en: { common_x_title: "X" } })).toEqual([
      "en/common_x_title: ko.json 에 없는 키",
    ]);
  });

  it("rejects variables the base text does not have", () => {
    expect(
      catalogProblems({ ko: { notify_x_days: "{days}일마다" }, en: { notify_x_days: "every {n}" } })
    ).toEqual(["en/notify_x_days: 기본 문구에 없는 {n}"]);
  });

  it("lets another locale leave keys out and use plural branches", () => {
    expect(
      catalogProblems({
        ko: { notify_x_days: "{days}일마다" },
        en: { notify_x_days: "{days, plural, one {every day} other {every # days}}" },
      })
    ).toEqual([]);
  });
});

describe("baseSource", () => {
  it("types parameters by kind", () => {
    const source = baseSource({
      common_x_count: "{name} {n, plural, other {#개}} {mode, select, a {A} other {B}}",
    });
    expect(source).toContain(
      "common_x_count: (inputs: { name: CopyValue; n: number; mode: string }, options?: CopyOptions): string =>"
    );
  });

  it("takes optional inputs for a text without parameters", () => {
    expect(baseSource({ common_cancel: "취소" })).toContain(
      "common_cancel: (inputs?: Record<string, never>, options?: CopyOptions): string =>"
    );
  });

  it("registers the base texts", () => {
    expect(baseSource({ common_cancel: "취소" })).toContain(
      'registerBundledCopy("ko", {\n  common_cancel: "취소",\n});'
    );
  });
});

describe("localeSource", () => {
  it("registers that locale's texts", () => {
    expect(localeSource("en", { common_cancel: "Cancel" })).toContain(
      'registerBundledCopy("en", {\n  common_cancel: "Cancel",\n});'
    );
  });
});

describe("catalog keys", () => {
  /** 키를 쓰는 곳: 화면·도메인 코드의 `m.<키>`. */
  const sources = SCAN_ROOTS.flatMap((root) => filesUnder(join(REPO_ROOT, root)))
    .filter((path) => /\.(ts|tsx)$/.test(path) && !/\.test\.tsx?$|\.generated\.ts$/.test(path))
    .map((path) => fs.readFileSync(path, "utf8"))
    .join("\n");

  it("are all used", () => {
    const unused = Object.keys(readCatalogs().ko ?? {}).filter(
      (key) => !new RegExp(`\\bm\\.${key}\\b`).test(sources)
    );
    expect(unused).toEqual([]);
  });
});
