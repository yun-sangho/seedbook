import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 문구(`m.<키>()`)를 그리는 화면은 `useCopyVersion()` 을 불러 서버 문구를 받거나 언어가 바뀌면 다시 그린다
 * (`lib/live-copy.ts`). 이 훅이 없으면 앱을 다시 열 때까지 옛 문구가 남는다.
 *
 * 컴포넌트(대문자로 시작하는 함수) 몸에서 `m.` 를 부르는 파일은 그 컴포넌트가 훅을 부르는지 본다. 같은 파일의
 * 하위 컴포넌트는 부모가 다시 그려질 때 같이 그려지므로 export 한 컴포넌트만 본다.
 */
const SRC_ROOT = resolve(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(path);
    return entry.name.endsWith(".tsx") && !entry.name.includes(".test.") ? [path] : [];
  });
}

/** export 한 컴포넌트의 이름과 몸 (다음 맨 앞 `}` 또는 `};` 까지). */
function exportedComponents(source: string): { name: string; body: string }[] {
  const found: { name: string; body: string }[] = [];
  // 함수 선언, 또는 화살표 함수를 담은 상수 (`START_AGREEMENTS = [ … ]` 같은 표는 컴포넌트가 아니다).
  const start =
    /^export (?:default )?(?:function ([A-Z]\w*)|const ([A-Z]\w*)\b[^=]*= (?:async )?\()/gm;
  for (const match of source.matchAll(start)) {
    const rest = source.slice(match.index);
    const end = rest.search(/^\};?$/m);
    found.push({ name: match[1] ?? match[2] ?? "", body: end === -1 ? rest : rest.slice(0, end) });
  }
  return found;
}

/** 맨 위 상수(`const TABS = [ … ];`, `const LABELS = { … };`) — 파일을 읽을 때 한 번만 채워져 받은 문구가 닿지 않는다. */
function moduleConstants(source: string): { name: string; body: string }[] {
  const found: { name: string; body: string }[] = [];
  const start = /^(?:export )?const ([A-Za-z_]\w*)\b[^=]*= [[{]\s*$/gm;
  for (const match of source.matchAll(start)) {
    const rest = source.slice(match.index);
    const end = rest.search(/^[\]}]( as const)?;$/m);
    found.push({ name: match[1] ?? "", body: end === -1 ? rest : rest.slice(0, end) });
  }
  return found;
}

describe("screens that show catalog copy", () => {
  it("do not keep copy in module constants (filled once, live copy never reaches them)", () => {
    const frozen: string[] = [];
    for (const file of sourceFiles(SRC_ROOT)) {
      const source = readFileSync(file, "utf8");
      if (!source.includes('from "@seedbook/domain/copy"')) continue;
      for (const { name, body } of moduleConstants(source)) {
        if (/\bm\.\w+\(/.test(body)) frozen.push(`${relative(SRC_ROOT, file)}: ${name}`);
      }
    }
    expect(frozen).toEqual([]);
  });

  it("re-render when the copy changes (useCopyVersion)", () => {
    const missing: string[] = [];
    for (const file of sourceFiles(SRC_ROOT)) {
      const source = readFileSync(file, "utf8");
      if (!source.includes('from "@seedbook/domain/copy"')) continue;
      for (const { name, body } of exportedComponents(source)) {
        if (/\bm\.\w+\(/.test(body) && !body.includes("useCopyVersion()")) {
          missing.push(`${relative(SRC_ROOT, file)}: ${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
