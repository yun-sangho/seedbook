import fs from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { __unstable__loadDesignSystem } from "tailwindcss";

/**
 * SEED Design 으로 될 UI 를 직접 만드는 것을 막는 가드 (CLAUDE.md "UI 는 SEED Design 먼저").
 *
 * 앱 화면 코드(`apps/mobile/src`)에서 찾는 것:
 * - 원시 상호작용 요소: `<button>`·`<input>`·`<select>`·`<textarea>`·`<dialog>`·`<details>`·`<summary>`·
 *   `<progress>`·`<meter>` → SEED ActionButton·TextField·Select·Checkbox·Switch·Dialog·BottomSheet 등.
 * - 상호작용 역할을 손으로 단 요소 (`role="button"`·`"switch"`·`"tab"` …) 와 `onClick` 을 단 비상호작용 요소
 *   (`<div onClick>`·`<li onClick>` …) — 리스트 행·탭·칩을 직접 만든 흔적.
 * - SEED 토큰이 아닌 색: 문자열 안의 hex(`#2f8a40`)·`rgb()`·`hsl()`·`oklch()`, Tailwind 기본 팔레트 색
 *   클래스(`text-red-600`·`bg-white`). SEED 색은 `bg-bg-*`·`text-fg-*`·`border-stroke-*`·`*-palette-*`.
 * - SEED 토큰이 아닌 간격·크기: Tailwind 임의값(`mt-[2px]`·`rounded-[20px]`, `var(--seed-…)` 만 쓴 것은 제외),
 *   Tailwind 숫자 간격(`p-4`·`gap-2` — SEED 는 `p-x4`·`gap-x2`).
 * - CSS 가 나오지 않는 SEED 토큰 클래스: SEED tailwind4 테마는 `p-*`·`m-*`·`gap-*`·`w-*` 같은 몇 유틸리티만
 *   `--dimension-*` 로 정의해, 그 밖의 유틸리티에 SEED 값을 붙이거나(`inset-y-x3`·`top-x2`·`translate-x-x2`)
 *   음수로 쓰면(`-mx-x4`) 빌드 CSS 에 아무것도 나오지 않고 조용히 무시된다. 앱의 `globals.css` 를 Tailwind 로
 *   그대로 읽어(`loadSeedTheme`) SEED 값(`x3`·`r2`·`s1` …)으로 끝나는 클래스가 실제로 CSS 를 만드는지 본다 →
 *   `inset-y-[var(--seed-dimension-x3)]`, 음수는 `-mx-[var(--seed-dimension-x4)]` 나 SEED `Box` 의 `bleed*`.
 *
 * `seed-ui-guard.test.ts` 가 파일별 **찾은 것 목록**을 기준선(`seed-ui.baseline.json`)과 비교한다 — 새로 생기면
 * 실패, 없어지면 기준선을 줄이라고 실패 (ratchet). 줄 번호에는 기대지 않는다. 꼭 직접 만들어야 하는 줄은 그 줄이나
 * 윗줄에 `// seed-ignore: <이유>` (JSX 안에서는 `{/* seed-ignore: <이유> *\/}`).
 *
 * 문자열·주석·정규식·템플릿만 가르는 작은 렉서다 (TS AST 없이, `packages/copy/scripts/hardcoded-copy.ts` 와 같은 방식).
 */

export const APP_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const SCAN_ROOT = join(APP_ROOT, "src");
export const BASELINE_PATH = join(APP_ROOT, "seed-ui.baseline.json");

/** 세지 않는 곳 (`apps/mobile/src` 기준). */
const EXCLUDED = [
  /\.test\.tsx?$/,
  /\/testing\//,
  // SEED 가 준 스니펫 그대로 (seed-design CLI 로 받은 것)
  /^seed-design\//,
  // 3D 정원 — three.js 재질 색·기하는 SEED 토큰으로 나타낼 수 없다
  /^features\/garden\/plant-3d\//,
  // 개발용 FAB (dev 빌드에서만)
  /^components\/dev-tools\//,
  // SEED 브랜드 토큰 값을 정하는 곳 (`seed-brand.test.ts` 가 따로 본다)
  /^seed-brand\.css$/,
];

/** 원시 상호작용 요소 — SEED 컴포넌트가 있다. */
const RAW_ELEMENTS = new Set([
  "button",
  "input",
  "select",
  "textarea",
  "dialog",
  "details",
  "summary",
  "progress",
  "meter",
]);

/** 손으로 달면 SEED 컴포넌트를 직접 만든 것인 역할. */
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "checkbox",
  "radio",
  "radiogroup",
  "switch",
  "tab",
  "tablist",
  "tabpanel",
  "dialog",
  "alertdialog",
  "menu",
  "menuitem",
  "listbox",
  "option",
  "slider",
  "progressbar",
]);

/** `onClick` 을 달아도 되는 요소 (원래 상호작용 요소 — 원시 요소는 따로 센다). */
const CLICKABLE_ELEMENTS = new Set(["a", "label", ...RAW_ELEMENTS]);

const TAILWIND_PALETTE =
  "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const COLOR_UTILITY =
  "bg|text|border(?:-[xytrbl])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|decoration|accent|caret|placeholder|shadow";
const TAILWIND_COLOR_CLASS = new RegExp(
  `^-?(?:${COLOR_UTILITY})-(?:(?:${TAILWIND_PALETTE})-\\d{2,3}|white|black)(?:\\/\\d+)?$`
);
const SPACING_UTILITY =
  "p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y|inset|inset-x|inset-y|top|right|bottom|left";
/** `p-0`·`inset-0` 은 값이 없는 것이라 세지 않는다. */
const TAILWIND_SPACING_CLASS = new RegExp(
  `^-?(?:${SPACING_UTILITY})-(?:[1-9]\\d*(?:\\.5)?|0\\.5)$`
);
/** 임의값 유틸리티 `mt-[2px]` (변형 `max-[359px]:` 는 앞에서 떼어 낸다). */
const ARBITRARY_VALUE = /^-?[a-z][a-z0-9-]*-\[(.+)\]$/;
/** 임의값이어도 디자인 값이 아닌 것. */
const ARBITRARY_ALLOWED_UTILITY = /^-?(?:transition|will-change|content|animate)-\[/;
/** 임의값 안이 SEED 토큰 변수나 기기 안전 영역뿐이면 괜찮다: `top-[var(--seed-dimension-x6)]`, `pt-[env(safe-area-inset-top)]`. */
const TOKEN_ONLY = /^(?:var\(--seed-[a-z0-9_-]+\)|env\(safe-area-inset-[a-z]+\))$/;

const HEX_COLOR = /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/g;

/**
 * 앱의 Tailwind 설정(`src/globals.css` — tailwindcss + SEED tailwind4 테마)으로 클래스가 CSS 를 만드는지 아는 것.
 * `loadSeedTheme()` 으로 만든다.
 */
export interface SeedTheme {
  /** SEED 테마의 값 이름 (`x3`·`spacing-x-global-gutter`·`r2`·`s1`) — 이것으로 끝나는 클래스만 본다. */
  values: ReadonlySet<string>;
  /** 클래스(변형 포함)가 CSS 를 만드는가. */
  generates: (className: string) => boolean;
}

/** 값 이름을 모으는 SEED 테마 이름공간 — 색은 Tailwind 기본 유틸리티가 다 받아 빼고, `full` 은 글에도 흔한 말이라 뺀다. */
const SEED_VALUE_NAMESPACES = /^\s*--(dimension|radius|shadow)-([a-z0-9_-]+)\s*:/gm;

function packageDir(name: string, from: string): string {
  let dir = from;
  for (;;) {
    const candidate = join(dir, "node_modules", name);
    if (fs.existsSync(join(candidate, "package.json"))) return candidate;
    const up = dirname(dir);
    if (up === dir) throw new Error(`${name} 를 ${from} 에서 찾지 못했다`);
    dir = up;
  }
}

/** CSS `@import` 를 푼다 — 패키지는 `exports["."].style` (Vite·@tailwindcss/postcss 와 같은 `style` 조건). */
function resolveStylesheet(id: string, base: string): string {
  if (id.startsWith(".") || id.startsWith("/")) return resolve(base, id);
  const dir = packageDir(id, base);
  const pkg = JSON.parse(fs.readFileSync(join(dir, "package.json"), "utf8")) as {
    exports?: Record<string, string | { style?: string }>;
    style?: string;
  };
  const entry = pkg.exports?.["."];
  const file = typeof entry === "string" ? entry : (entry?.style ?? pkg.style ?? "index.css");
  return join(dir, file);
}

export async function loadSeedTheme(root = SCAN_ROOT): Promise<SeedTheme> {
  const values = new Set<string>();
  const designSystem = await __unstable__loadDesignSystem(
    fs.readFileSync(join(root, "globals.css"), "utf8"),
    {
      base: root,
      loadStylesheet: async (id, base) => {
        const path = resolveStylesheet(id, base);
        const content = fs.readFileSync(path, "utf8");
        if (id === "@seed-design/tailwind4-theme") {
          for (const m of content.matchAll(SEED_VALUE_NAMESPACES)) {
            if (m[2] !== "full") values.add(m[2] ?? "");
          }
        }
        return { path, base: dirname(path), content };
      },
    }
  );
  if (values.size === 0) throw new Error("SEED tailwind4 테마의 값 이름을 찾지 못했다");
  return {
    values,
    generates: (className) => designSystem.candidatesToCss([className])[0] != null,
  };
}

/** 변형(`dark:`·`max-[359px]:`)과 `!` 를 뗀 유틸리티. */
function utilityOf(token: string): string {
  const important = token.replace(/^!|!$/g, "");
  // 변형 구분 `:` 은 대괄호 밖의 것만.
  let depth = 0;
  let cut = 0;
  for (let i = 0; i < important.length; i += 1) {
    const c = important[i];
    if (c === "[") depth += 1;
    else if (c === "]") depth -= 1;
    else if (c === ":" && depth === 0) cut = i + 1;
  }
  return important.slice(cut);
}

/** SEED 값으로 끝나는데 CSS 를 만들지 않는 클래스면 그 클래스를 돌려준다 (`inset-y-x3`, `-mx-x4`). */
export function noCssFinding(token: string, theme: SeedTheme): string | null {
  const utility = utilityOf(token);
  if (!/^-?[a-z][a-z0-9_-]*$/.test(utility)) return null;
  const seedValue = [...theme.values].some((name) => utility.endsWith(`-${name}`));
  if (!seedValue || theme.generates(token)) return null;
  return `no CSS: ${token}`;
}

const IGNORE_MARK = /\/[/*]\s*seed-ignore:\s*\S/;

export interface SeedUiFinding {
  file: string;
  line: number;
  /** 비교용 — `<button>`, `role="tab" on <div>`, `onClick on <li>`, `#2f8a40`, `rgba(`, `mt-[2px]`, `text-red-600`, `p-4`. */
  text: string;
}

/** `/` 가 정규식의 시작일 수 있는 앞 글자 (나눗셈이 아닌 자리). */
const REGEX_PREFIX = /[(,=:[!&|?{;+\-*%~^]$|^$|\b(?:return|typeof|case|in|of|void|delete|throw)$/;

interface Masked {
  /** 주석은 공백으로, 문자열 리터럴은 따옴표만 남기고 안을 공백으로 (위치는 원본과 같다). */
  code: string;
  /** 문자열 리터럴(템플릿 포함)의 안쪽 — 원본 위치와 함께. */
  strings: { text: string; start: number }[];
}

function blank(text: string): string {
  return text.replace(/[^\n]/g, " ");
}

/** 주석·문자열을 가른다. CSS 는 문자열 없이 주석만 가린다. */
function mask(source: string, css: boolean): Masked {
  let code = "";
  const strings: Masked["strings"] = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (!css && ch === "/" && next === "/") {
      const end = source.indexOf("\n", i);
      const stop = end === -1 ? source.length : end;
      code += blank(source.slice(i, stop));
      i = stop;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      code += blank(source.slice(i, stop));
      i = stop;
      continue;
    }
    if (!css && (ch === '"' || ch === "'" || ch === "`")) {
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
      const inner = source.slice(start + 1, i);
      strings.push({ text: inner, start: start + 1 });
      code += ch + blank(inner) + (i < source.length && source[i] !== "\n" ? source[i] : "");
      if (i < source.length && source[i] === "\n") code += "\n";
      i += 1;
      continue;
    }
    if (!css && ch === "/" && next !== ">" && REGEX_PREFIX.test(code.trimEnd().slice(-12))) {
      // 정규식 리터럴 — 안의 따옴표를 문자열로 보지 않는다.
      const start = i;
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
      code += blank(source.slice(start, i));
      continue;
    }
    code += ch;
    i += 1;
  }
  return { code, strings };
}

/** 여는 태그 `<tag …>` 의 끝 (`>` 를 넘은 위치) — `{…}` 안의 `>` (`=>`) 는 넘는다. */
function tagEnd(code: string, from: number): number {
  let depth = 0;
  for (let i = from; i < code.length; i += 1) {
    const c = code[i];
    if (c === "{") depth += 1;
    else if (c === "}") depth -= 1;
    else if (c === ">" && depth === 0) return i + 1;
  }
  return code.length;
}

/** 클래스 토큰 하나를 본다 — 변형(`dark:`·`max-[359px]:`·`group-has-[…]:`)을 떼고 유틸리티만. */
export function classFinding(token: string): string | null {
  const utility = utilityOf(token);
  if (TAILWIND_COLOR_CLASS.test(utility)) return utility;
  if (TAILWIND_SPACING_CLASS.test(utility)) return utility;
  const arbitrary = ARBITRARY_VALUE.exec(utility);
  if (arbitrary) {
    if (ARBITRARY_ALLOWED_UTILITY.test(utility)) return null;
    if (TOKEN_ONLY.test(arbitrary[1] ?? "")) return null;
    return utility;
  }
  // 임의 속성 `[mask-type:luminance]`
  if (/^\[[a-z-]+:.+\]$/.test(utility)) return utility;
  return null;
}

/**
 * 문자열 안에서 클래스 이름으로 읽을 부분 — 템플릿의 글자 부분과, `${…}` 식 안의 따옴표 문자열
 * (`${open ? "p-x4" : "p-3"}`). 식의 코드 자체는 클래스로 자르지 않는다.
 */
function classTextsOf(text: string): { text: string; start: number }[] {
  const parts: { text: string; start: number }[] = [];
  let literalStart = 0;
  let i = 0;
  while (i < text.length) {
    if (text[i] === "\\") {
      i += 2;
      continue;
    }
    if (text[i] === "$" && text[i + 1] === "{") {
      parts.push({ text: text.slice(literalStart, i), start: literalStart });
      let depth = 1;
      let j = i + 2;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth += 1;
        else if (text[j] === "}") depth -= 1;
        j += 1;
      }
      const expression = text.slice(i + 2, j - 1);
      for (const m of expression.matchAll(/(["'])((?:\\.|(?!\1)[^\\])*)\1/g)) {
        parts.push({ text: m[2] ?? "", start: i + 2 + (m.index ?? 0) + 1 });
      }
      i = j;
      literalStart = j;
      continue;
    }
    i += 1;
  }
  parts.push({ text: text.slice(literalStart), start: literalStart });
  return parts;
}

/**
 * 소스 하나에서 SEED 가 아닌 UI 를 찾는다. `file` 이 `.css` 면 색 값만 본다. `theme` 을 주면 CSS 가 나오지 않는
 * SEED 토큰 클래스도 찾는다.
 */
export function findSeedUiIssues(source: string, file = "", theme?: SeedTheme): SeedUiFinding[] {
  const css = file.endsWith(".css");
  const lines = source.split("\n");
  const lineOf = (offset: number) => source.slice(0, offset).split("\n").length;
  const ignored = (line: number) =>
    IGNORE_MARK.test(lines[line - 1] ?? "") || IGNORE_MARK.test(lines[line - 2] ?? "");
  const found: SeedUiFinding[] = [];
  const report = (text: string, offset: number) => {
    const line = lineOf(offset);
    if (!ignored(line)) found.push({ file, line, text });
  };
  const colorLiterals = (text: string, offset: number) => {
    for (const m of text.matchAll(HEX_COLOR)) report(m[0].toLowerCase(), offset + (m.index ?? 0));
    for (const m of text.matchAll(COLOR_FUNCTION)) report(m[0], offset + (m.index ?? 0));
  };

  const { code, strings } = mask(source, css);
  if (css) {
    colorLiterals(code, 0);
    return found;
  }

  for (const { text, start } of strings) {
    colorLiterals(text, start);
    for (const part of classTextsOf(text)) {
      for (const m of part.text.matchAll(/\S+/g)) {
        const offset = start + part.start + (m.index ?? 0);
        const finding = classFinding(m[0]);
        if (finding) report(finding, offset);
        const noCss = theme ? noCssFinding(m[0], theme) : null;
        if (noCss) report(noCss, offset);
      }
    }
  }

  // JSX 여는 태그 — 소문자 이름 (컴포넌트는 대문자), 앞이 식별자가 아닌 `<`.
  for (const m of code.matchAll(/(?<![\w$.)\]])<([a-z][a-z0-9]*)(?=[\s/>])/g)) {
    const tag = m[1] ?? "";
    const start = m.index ?? 0;
    const end = tagEnd(code, start + 1 + tag.length);
    const attrs = code.slice(start, end);
    const original = source.slice(start, end);
    if (RAW_ELEMENTS.has(tag)) report(`<${tag}>`, start);
    const role = /\brole=(["'])/.exec(attrs);
    if (role) {
      const value = /\brole=["']([^"']*)["']/.exec(original)?.[1] ?? "";
      if (INTERACTIVE_ROLES.has(value)) report(`role="${value}" on <${tag}>`, start + role.index);
    }
    const click = /\bonClick=/.exec(attrs);
    if (click && !CLICKABLE_ELEMENTS.has(tag)) report(`onClick on <${tag}>`, start + click.index);
  }

  return found.sort((a, b) => a.line - b.line);
}

function sourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(path);
    return /\.(ts|tsx|css)$/.test(entry.name) && !/\.d\.ts$/.test(entry.name) ? [path] : [];
  });
}

/** `apps/mobile/src` 전체 — 파일(`src` 기준 경로) → 찾은 것. */
export function scanApp(root = SCAN_ROOT, theme?: SeedTheme): Map<string, SeedUiFinding[]> {
  const result = new Map<string, SeedUiFinding[]>();
  for (const path of sourceFiles(root)) {
    const file = relative(root, path);
    if (EXCLUDED.some((pattern) => pattern.test(file))) continue;
    const found = findSeedUiIssues(fs.readFileSync(path, "utf8"), file, theme);
    if (found.length > 0) result.set(file, found);
  }
  return new Map([...result].sort(([a], [b]) => a.localeCompare(b)));
}

/** 파일 → 찾은 것 (정렬, 같은 것이 여러 번이면 그 수만큼). */
export type Baseline = Record<string, string[]>;

export function textsOf(scan: Map<string, SeedUiFinding[]>): Baseline {
  return Object.fromEntries(
    [...scan].map(([file, found]) => [
      file,
      found.map((item) => item.text).sort((a, b) => a.localeCompare(b)),
    ])
  );
}

/** `a` 에는 있고 `b` 에는 없는 것 (같은 것이 여러 번이면 개수까지 본다). */
export function missingFrom(a: readonly string[], b: readonly string[]): string[] {
  const left = new Map<string, number>();
  for (const text of b) left.set(text, (left.get(text) ?? 0) + 1);
  const missing: string[] = [];
  for (const text of a) {
    const count = left.get(text) ?? 0;
    if (count > 0) left.set(text, count - 1);
    else missing.push(text);
  }
  return missing;
}

export interface BaselineDiff {
  /** 기준선에 없는 새 것 — SEED 컴포넌트·토큰으로 바꾸거나 `// seed-ignore: <이유>`. */
  added: Record<string, string[]>;
  /** 기준선에는 있는데 없어진 것 — 기준선을 줄인다. */
  removed: Record<string, string[]>;
}

export function diffBaseline(current: Baseline, baseline: Baseline): BaselineDiff {
  const added: Record<string, string[]> = {};
  const removed: Record<string, string[]> = {};
  for (const file of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
    const now = current[file] ?? [];
    const before = baseline[file] ?? [];
    const plus = missingFrom(now, before);
    const minus = missingFrom(before, now);
    if (plus.length > 0) added[file] = plus;
    if (minus.length > 0) removed[file] = minus;
  }
  return { added, removed };
}

export function readBaseline(): Baseline {
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8")) as Baseline;
}

export function writeBaseline(texts: Baseline): void {
  const sorted = Object.fromEntries(Object.entries(texts).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
}
