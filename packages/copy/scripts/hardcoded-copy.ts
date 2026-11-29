import fs from "node:fs";
import { join, relative } from "node:path";
import { PACKAGE_ROOT, REPO_ROOT } from "./catalog";

/**
 * 코드에 직접 쓴 한글 문구를 찾는다 — 문자열 리터럴(`'…'`·`"…"`·`` `…` ``)과 JSX 텍스트 중 한글이 있는 것.
 * 주석은 세지 않는다. `hardcoded-copy.test.ts` 가 파일별 개수를 기준선(`hardcoded-copy.baseline.json`)과
 * 비교한다 — 늘면 실패, 줄면 기준선을 줄이라고 실패 (ratchet).
 *
 * 문자열·주석·정규식·템플릿만 가르는 작은 렉서다 (TS AST 없이). JSX 텍스트는 문자열·주석 밖에 남은 한글
 * 덩어리로 센다.
 */

/** 화면 문구를 찾는 곳 (레포 기준). */
export const SCAN_ROOTS = [
  "apps/mobile/src",
  "apps/web/app/(site)",
  "packages/domain/src",
] as const;

/** 세지 않는 곳 — 사용자에게 보이지 않거나 카탈로그 대상이 아닌 것. */
const EXCLUDED = [
  /\.test\.tsx?$/,
  /\.generated\.ts$/,
  /\/testing\//,
  // 개발용 FAB·dev 화면 (dev 빌드에서만)
  /^apps\/mobile\/src\/components\/dev-tools\//,
  /^apps\/web\/app\/\(site\)\/dev\//,
  // 날짜로 고정된 약관·개인정보처리방침 문서
  /^packages\/domain\/src\/legal\/documents\//,
  // 문구 런타임 — 문구 문법 검사 메시지는 개발자·검수 도구용이다
  /^packages\/domain\/src\/copy-runtime\.ts$/,
];

export const BASELINE_PATH = join(PACKAGE_ROOT, "hardcoded-copy.baseline.json");

/** 이 줄(또는 바로 윗줄)에 있으면 그 줄의 문구를 세지 않는다: `// copy-ignore: <이유>`. */
const IGNORE_MARK = /\/\/\s*copy-ignore:\s*\S/;
/** 로그는 문구가 아니다. */
const LOG_CALL = /\bconsole\.(?:log|info|warn|error|debug)\(/;

const HANGUL = /[가-힣ㄱ-ㅎㅏ-ㅣ]/;

export interface HardcodedCopy {
  file: string;
  line: number;
  text: string;
}

/** `/` 가 정규식의 시작일 수 있는 앞 글자 (나눗셈이 아닌 자리). */
const REGEX_PREFIX = /[(,=:[!&|?{;+\-*%~^]$|^$|\b(?:return|typeof|case|in|of|void|delete|throw)$/;

/** 소스 하나에서 한글 문구를 찾는다. */
export function findHardcodedCopy(source: string, file = ""): HardcodedCopy[] {
  const found: HardcodedCopy[] = [];
  const lines = source.split("\n");
  const ignoredLine = (line: number) => {
    const here = lines[line - 1] ?? "";
    const above = lines[line - 2] ?? "";
    return IGNORE_MARK.test(here) || IGNORE_MARK.test(above) || LOG_CALL.test(here);
  };
  const report = (text: string, start: number) => {
    if (!HANGUL.test(text)) return;
    const line = source.slice(0, start).split("\n").length;
    if (ignoredLine(line)) return;
    found.push({ file, line, text: text.trim().replace(/\s+/g, " ") });
  };

  let code = ""; // 문자열·주석을 뺀 코드 (정규식 판단과 JSX 텍스트용)
  let codeStart = 0;
  const flushCode = (end: number) => {
    // 문자열·주석 밖의 한글 덩어리 = JSX 텍스트.
    for (const match of code.matchAll(/[^<>{}]*[가-힣][^<>{}]*/g)) {
      report(match[0], codeStart + (match.index ?? 0));
    }
    code = "";
    codeStart = end;
  };

  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      flushCode(i);
      const end = source.indexOf("\n", i);
      i = end === -1 ? source.length : end;
      codeStart = i;
      continue;
    }
    if (ch === "/" && next === "*") {
      flushCode(i);
      const end = source.indexOf("*/", i + 2);
      i = end === -1 ? source.length : end + 2;
      codeStart = i;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      // JSX 속성 값 `title="…"` 도 문자열이다. JSX 텍스트 안의 따옴표(`'홈 화면에 추가'`)는 문자열이 아니지만
      // 어느 쪽이든 그 덩어리에 한글이 있으면 한 번 센다.
      flushCode(i);
      const start = i;
      i += 1;
      let depth = 0;
      while (i < source.length) {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (ch === "`" && c === "$" && source[i + 1] === "{") depth += 1;
        else if (ch === "`" && depth > 0 && c === "}") depth -= 1;
        else if (c === ch && depth === 0) break;
        else if (ch !== "`" && c === "\n") break; // JSX 텍스트 안의 홑따옴표 — 줄에서 끝낸다
        i += 1;
      }
      report(source.slice(start + 1, i), start);
      i += 1;
      codeStart = i;
      continue;
    }
    // `/>` 는 JSX 자기 닫는 태그.
    if (ch === "/" && next !== ">" && REGEX_PREFIX.test(code.trimEnd())) {
      // 정규식 리터럴 — 안의 따옴표를 문자열로 보지 않는다.
      flushCode(i);
      i += 1;
      let inClass = false;
      while (i < source.length && source[i] !== "\n") {
        const c = source[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) break;
        i += 1;
      }
      i += 1;
      codeStart = i;
      continue;
    }
    code += ch;
    i += 1;
  }
  flushCode(source.length);
  return found;
}

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name) ? [path] : [];
  });
}

/** 레포 전체의 한글 문구 — 파일(레포 기준 경로) → 찾은 것. */
export function scanRepo(): Map<string, HardcodedCopy[]> {
  const result = new Map<string, HardcodedCopy[]>();
  for (const root of SCAN_ROOTS) {
    for (const path of sourceFiles(join(REPO_ROOT, root))) {
      const file = relative(REPO_ROOT, path);
      if (EXCLUDED.some((pattern) => pattern.test(file))) continue;
      const found = findHardcodedCopy(fs.readFileSync(path, "utf8"), file);
      if (found.length > 0) result.set(file, found);
    }
  }
  return new Map([...result].sort(([a], [b]) => a.localeCompare(b)));
}

export type Baseline = Record<string, number>;

export function countsOf(scan: Map<string, HardcodedCopy[]>): Baseline {
  return Object.fromEntries([...scan].map(([file, found]) => [file, found.length]));
}

export function readBaseline(): Baseline {
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8")) as Baseline;
}

export function writeBaseline(counts: Baseline): void {
  fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(counts, null, 2)}\n`);
}
