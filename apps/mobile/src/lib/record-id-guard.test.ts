import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 기기가 만드는 레코드 id 는 `uuidv7()` (`@seedbook/domain/uuid-v7`) 로 만든다. 무작위 v4
 * (`crypto.randomUUID()`) 는 서버 기본 키 인덱스 아무 데나 들어가 행이 많아지면 쓰기가 무거워지고,
 * v7 은 만든 시각 순이라 인덱스 끝에 붙는다.
 *
 * 레코드 id 가 아닌 무작위 값만 허용한다:
 * - `lib/native/live-update.ts` — OTA 설치 id (기기 저장소에만 두고 서버 보고에 쓰는 표식, 정렬 이득이 없다)
 */
const SRC_ROOT = resolve(__dirname, "..");
const ALLOWED_FILES = ["lib/native/live-update.ts"];
const RANDOM_UUID = /\brandomUUID\s*\(/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    if (!/\.(ts|tsx)$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) return [];
    return [path];
  });
}

describe("record ids", () => {
  it("are made with uuidv7, not crypto.randomUUID", () => {
    const violations = sourceFiles(SRC_ROOT)
      .map((file) => relative(SRC_ROOT, file))
      .filter((rel) => !ALLOWED_FILES.includes(rel))
      .filter((rel) => RANDOM_UUID.test(readFileSync(join(SRC_ROOT, rel), "utf8")));

    expect(violations).toEqual([]);
  });
});
