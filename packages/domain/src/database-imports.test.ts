import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * database 패키지가 (직접이든 다른 domain 모듈을 거쳐서든) 읽는 domain 모듈은 다른 모듈을 **같은 패키지
 * 이름으로만** import 한다 (`import { … } from "@seedbook/domain/<모듈>"`, 자기 참조).
 *
 * - database 패키지의 타입 검사(`pnpm check-types` — `tsc`, nodenext)는 domain 파일 안의 확장자 없는 상대
 *   import 를 오류로 본다. 이 이유가 남아 있다.
 * - (예전 이유) 운영 stock-crawler 가 database 의 CommonJS dist 를 node 로 실행했다 — node 는 확장자 없는 상대
 *   import 를 못 푼다. stock-crawler 는 서버에 합쳤고 운영 서버는 소스를 Vite 로 묶으므로(`apps/server/dist`) 이제
 *   database dist 를 node 로 돌리는 곳은 없다. database tsconfig 를 bundler 해석으로 바꾸면 이 테스트를 지울 수 있다.
 * - 패키지 이름으로 가져오면 node·nodenext·Vite 모두 package exports(`./*` → `./src/*.ts`)로 푼다.
 *   문구(`copy.generated.ts` → `copy-runtime.ts`)가 이 길을 쓴다.
 *
 * 외부 패키지·node 모듈·상대 경로 import 는 쓰지 않는다. 여러 파일에 걸친 서버 전용 로직은 database 에 둔다
 * (예: 약관 검증 `packages/database/src/legal/validate.ts`).
 */
const DOMAIN_SRC = new URL(".", import.meta.url).pathname;
const DATABASE_SRC = join(DOMAIN_SRC, "../../database/src");
const DOMAIN_IMPORT = /\bfrom\s+["']@seedbook\/domain(\/[^"']+)?["']/g;
/** 허용하는 import 문: `import { … } from "@seedbook/domain/<모듈>";` (여러 줄 가능). */
const SELF_IMPORT = /^import\s+(?:type\s+)?\{[^}]*\}\s*from\s*"@seedbook\/domain\/([\w./-]+)";$/gm;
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

/** 모듈과 그 모듈이 자기 참조로 읽는 모듈을 모두 (database 가 닿는 domain 모듈 전부). */
function reachableModules(roots: string[]): Map<string, string> {
  const reached = new Map<string, string>(); // subpath → 처음 닿은 경로
  const queue = roots.map((subpath) => ({ subpath, via: "database" }));
  while (queue.length > 0) {
    const next = queue.shift();
    if (!next || reached.has(next.subpath)) continue;
    reached.set(next.subpath, next.via);
    const file = join(DOMAIN_SRC, `${next.subpath}.ts`);
    if (!existsSync(file)) continue;
    for (const match of readFileSync(file, "utf8").matchAll(SELF_IMPORT)) {
      queue.push({ subpath: `/${match[1]}`, via: next.subpath });
    }
  }
  return reached;
}

describe("domain modules read by packages/database", () => {
  const imports = domainImportsOfDatabase();
  const modules = reachableModules([...imports.keys()]);

  it("are found (the scan reads database sources and follows self imports)", () => {
    expect(modules.has("/kst")).toBe(true);
    expect(modules.has("/copy-runtime")).toBe(true);
  });

  it.each([...modules])("@seedbook/domain%s imports only by package name", (subpath, via) => {
    const file = join(DOMAIN_SRC, `${subpath}.ts`);
    expect(existsSync(file), `${subpath} (${via})`).toBe(true);
    const source = readFileSync(file, "utf8").replace(SELF_IMPORT, "");
    expect(source).not.toMatch(ANY_IMPORT);
  });
});
