import fs from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildOutputs,
  isServerKey,
  PARAGLIDE_DIR,
  REPO_ROOT,
  readCatalog,
  SERVER_COPY_PATH,
  serverCopySource,
} from "./catalog";
import { SCAN_ROOTS } from "./hardcoded-copy";

function filesUnder(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

describe("generated copy files", () => {
  it("match messages/ko.json (pnpm --filter @seedbook/copy generate)", async () => {
    const outputs = await buildOutputs();
    const stale = [...outputs]
      .filter(
        ([path, content]) => !fs.existsSync(path) || fs.readFileSync(path, "utf8") !== content
      )
      .map(([path]) => relative(REPO_ROOT, path));
    const extra = filesUnder(PARAGLIDE_DIR)
      .filter((path) => !outputs.has(path))
      .map((path) => relative(REPO_ROOT, path));
    expect({ stale, extra }).toEqual({ stale: [], extra: [] });
  });

  it("the server copy file has only server keys and no imports", () => {
    const source = fs.readFileSync(SERVER_COPY_PATH, "utf8");
    expect(source).not.toMatch(/\bfrom\s+["']|^\s*import\b|\brequire\(/m);
    const keys = [...source.matchAll(/^export const (\w+)/gm)].map((match) => match[1]);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((key) => key !== undefined && isServerKey(key))).toBe(true);
  });
});

describe("serverCopySource", () => {
  async function load(catalog: Record<string, string>) {
    const dir = fs.mkdtempSync(join(PARAGLIDE_DIR, "../../.tmp-"));
    try {
      const file = join(dir, "copy.ts");
      fs.writeFileSync(file, serverCopySource(catalog));
      return (await import(file)) as Record<string, (inputs?: unknown) => string>;
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  it("fills {name} parameters", async () => {
    const copy = await load({ notify_x_days: "{days}일마다" });
    expect(copy.notify_x_days?.({ days: 3 })).toBe("3일마다");
  });

  it("returns plain text as is", async () => {
    const copy = await load({ notify_x_once: "한 번" });
    expect(copy.notify_x_once?.()).toBe("한 번");
  });

  it("keeps backticks, backslashes and $ literal", async () => {
    const copy = await load({ push_x_body: "`벗어남` \\ $5 {n}개" });
    expect(copy.push_x_body?.({ n: 2 })).toBe("`벗어남` \\ $5 2개");
  });

  it("leaves out keys that are not server keys", () => {
    expect(serverCopySource({ settings_x_title: "설정" })).not.toContain("settings_x_title");
  });
});

describe("catalog keys", () => {
  /** 키를 쓰는 곳: 화면 코드(`m.<key>`), 서버 공용 키는 domain 이 생성 파일에서 import. */
  const sources = SCAN_ROOTS.flatMap((root) => filesUnder(join(REPO_ROOT, root)))
    .filter((path) => /\.(ts|tsx)$/.test(path) && !/\.test\.tsx?$|\.generated\.ts$/.test(path))
    .map((path) => fs.readFileSync(path, "utf8"))
    .join("\n");

  it("are all used", () => {
    const unused = Object.keys(readCatalog()).filter(
      (key) => !new RegExp(`\\b${key}\\b`).test(sources)
    );
    expect(unused).toEqual([]);
  });
});
