import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 앱 화면은 Vite SPA 라 `"use client"` 지시문은 뜻이 없다. SEED 스니펫(`seed-design/`)만
 * SEED CLI 가 만든 원본 그대로 두려고 남긴다.
 */
const SRC_ROOT = resolve(__dirname, "..");
const SEED_SNIPPETS_DIR = "seed-design/";
const USE_CLIENT = /^\s*["']use client["'];?\s*$/m;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (!/\.(ts|tsx)$/.test(entry.name)) return [];
    return [path];
  });
}

describe('"use client" directives', () => {
  it("are not used outside the SEED snippets", () => {
    const violations = sourceFiles(SRC_ROOT)
      .map((file) => relative(SRC_ROOT, file))
      .filter((rel) => !rel.startsWith(SEED_SNIPPETS_DIR))
      .filter((rel) => USE_CLIENT.test(readFileSync(join(SRC_ROOT, rel), "utf8")));

    expect(violations).toEqual([]);
  });
});
