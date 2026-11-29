import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * database 패키지가 import 하는 domain 모듈은 다른 모듈을 import 하지 않는다.
 *
 * - database 는 `tsc` (nodenext) 로 CommonJS dist 를 만들고, 그 dist 를 운영 stock-crawler 가 node 로
 *   실행한다. node 는 domain 의 `.ts` 를 타입만 지우고 바로 읽지만 확장자 없는 상대 import 는 못 푼다.
 * - nodenext 타입 검사도 domain 파일 안의 확장자 없는 상대 import 를 오류로 본다.
 *
 * 그래서 database 쪽에서 쓰는 것은 import 없는 파일(`kst.ts` 등)로 두고, 여러 파일에 걸친 것은
 * database 에 둔다 (예: 약관 검증 `packages/database/src/legal/validate.ts`).
 *
 * 예외 하나: 문구 카탈로그의 생성 파일 `copy.generated.ts` (`packages/copy/scripts/catalog.ts`). 그 자체가 import
 * 없는 파일이고, 패키지 이름(`@seedbook/domain/copy.generated`)으로 가져오면 node·nodenext 모두 package
 * exports 로 푼다 (자기 참조) — 상대 경로가 아니라 확장자 문제가 없다.
 */
const DOMAIN_SRC = new URL(".", import.meta.url).pathname;
const DATABASE_SRC = join(DOMAIN_SRC, "../../database/src");
const DOMAIN_IMPORT = /\bfrom\s+["']@seedbook\/domain(\/[^"']+)?["']/g;
/** 생성된 문구 파일을 가져오는 import 문 (위 예외). */
const GENERATED_COPY_IMPORT =
  /^import\s*\{[^}]*\}\s*from\s*"@seedbook\/domain\/copy\.generated";$/gm;
const ANY_IMPORT = /\bfrom\s+["']|^\s*import\s+["']|\brequire\(|\bimport\(/m;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts") ? [path] : [];
  });
}

function domainImportsOfDatabase(): Map<string, string[]> {
  const importers = new Map<string, string[]>();
  for (const file of sourceFiles(DATABASE_SRC)) {
    for (const match of readFileSync(file, "utf8").matchAll(DOMAIN_IMPORT)) {
      const subpath = match[1] ?? "/index";
      const list = importers.get(subpath) ?? [];
      list.push(relative(DATABASE_SRC, file));
      importers.set(subpath, list);
    }
  }
  return importers;
}

describe("domain modules imported by packages/database", () => {
  const imports = domainImportsOfDatabase();

  it("are found (the scan reads database sources)", () => {
    expect(imports.has("/kst")).toBe(true);
  });

  it.each([...imports])("@seedbook/domain%s has no imports of its own", (subpath, importers) => {
    const file = join(DOMAIN_SRC, `${subpath}.ts`);
    expect(existsSync(file), `${subpath} (${importers.join(", ")})`).toBe(true);
    const source = readFileSync(file, "utf8").replace(GENERATED_COPY_IMPORT, "");
    expect(source).not.toMatch(ANY_IMPORT);
  });

  it("the generated copy file they may import has no imports of its own", () => {
    const source = readFileSync(join(DOMAIN_SRC, "copy.generated.ts"), "utf8");
    expect(source).not.toMatch(ANY_IMPORT);
  });
});
