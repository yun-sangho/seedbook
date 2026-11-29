/**
 * 문구 런타임 (앱·소개 사이트·서버 공용). 키로 문구를 찾아 매개변수를 채운다.
 *
 * - 문구 표는 두 겹이다: **live** (서버가 내려준 지금 문구 — 운영 원본은 DB, 검수 앱에서 고치면 바로 바뀐다) 와
 *   **bundled** (빌드 때 레포 카탈로그 `packages/copy/messages/<locale>.json` 의 사본, 생성 파일
 *   `copy.generated.ts` 가 등록한다). 찾는 순서: live[언어] → bundled[언어] → live[기본 언어] → bundled[기본 언어] → 키.
 * - 문구 형식은 ICU MessageFormat 의 일부: `{name}`, `{n, plural, =0 {…} one {…} other {…}}` (`#` = 숫자),
 *   `{x, select, a {…} other {…}}`, 따옴표 규칙(`'{'`·`''`). 다국어의 복수형은 `Intl.PluralRules` 로 고른다.
 * - live 문구는 받을 때 검사한다 — 모르는 키, 문법 오류, 기본 문구에 없는 매개변수를 쓰는 문구는 버린다 (옛 앱이
 *   새 문구를 받아도 깨지지 않게).
 *
 * database 패키지가 (알림 문구를 거쳐) 이 파일을 읽으므로 다른 모듈을 import 하지 않는다 (`database-imports.test.ts`).
 */

export const BASE_COPY_LOCALE = "ko";

export type CopyValue = string | number;
export type CopyInputs = Readonly<Record<string, CopyValue>>;
export type CopyTexts = Readonly<Record<string, string>>;
export interface CopyOptions {
  /** 이 호출만 다른 언어로 (서버가 사용자마다 보낼 때). 없으면 지금 언어. */
  locale?: string;
}

export type CopyVariableKind = "value" | "plural" | "select";

// ─── 형식 (파서·포맷터) ─────────────────────────────────────────────────────

type CopyPart =
  | string
  | { type: "value"; name: string }
  | { type: "pound" }
  | { type: "plural" | "select"; name: string; options: Record<string, CopyPart[]> };

export class CopySyntaxError extends Error {
  constructor(message: string, pattern: string) {
    super(`${message}: ${JSON.stringify(pattern)}`);
    this.name = "CopySyntaxError";
  }
}

const NAME = /[A-Za-z0-9_]/;

/** 문구를 조각으로 나눈다. 문법이 틀리면 `CopySyntaxError`. */
export function parseCopy(pattern: string): CopyPart[] {
  let i = 0;
  const fail = (message: string): never => {
    throw new CopySyntaxError(message, pattern);
  };
  const skipSpaces = () => {
    while (i < pattern.length && /\s/.test(pattern[i] ?? "")) i += 1;
  };
  const readWord = () => {
    const start = i;
    while (i < pattern.length && NAME.test(pattern[i] ?? "")) i += 1;
    return pattern.slice(start, i);
  };

  const parseParts = (inPlural: boolean, nested: boolean): CopyPart[] => {
    const parts: CopyPart[] = [];
    let text = "";
    const flush = () => {
      if (text) parts.push(text);
      text = "";
    };
    while (i < pattern.length) {
      const ch = pattern[i] ?? "";
      const next = pattern[i + 1] ?? "";
      if (ch === "'") {
        if (next === "'") {
          text += "'";
          i += 2;
          continue;
        }
        if (next === "{" || next === "}" || (inPlural && next === "#")) {
          // 따옴표로 감싼 글자는 문법이 아니다. `''` 는 따옴표 하나.
          i += 1;
          while (i < pattern.length) {
            if (pattern[i] === "'" && pattern[i + 1] === "'") {
              text += "'";
              i += 2;
            } else if (pattern[i] === "'") {
              i += 1;
              break;
            } else {
              text += pattern[i];
              i += 1;
            }
          }
          continue;
        }
        text += ch;
        i += 1;
        continue;
      }
      if (ch === "{") {
        flush();
        i += 1;
        parts.push(parseArgument());
        continue;
      }
      if (ch === "}") {
        if (!nested) fail("짝이 없는 }");
        flush();
        return parts;
      }
      if (ch === "#" && inPlural) {
        flush();
        parts.push({ type: "pound" });
        i += 1;
        continue;
      }
      text += ch;
      i += 1;
    }
    if (nested) fail("닫히지 않은 {");
    flush();
    return parts;
  };

  const parseArgument = (): CopyPart => {
    skipSpaces();
    const name = readWord();
    if (!name) fail("매개변수 이름이 없다");
    skipSpaces();
    if (pattern[i] === "}") {
      i += 1;
      return { type: "value", name };
    }
    if (pattern[i] !== ",") fail("닫히지 않은 {");
    i += 1;
    skipSpaces();
    const type = readWord();
    if (type !== "plural" && type !== "select") fail("형식은 plural·select 만 쓴다");
    skipSpaces();
    if (pattern[i] !== ",") fail(`${type} 뒤에 , 가 없다`);
    i += 1;
    const options: Record<string, CopyPart[]> = {};
    while (true) {
      skipSpaces();
      if (i >= pattern.length) fail("닫히지 않은 {");
      if (pattern[i] === "}") {
        i += 1;
        break;
      }
      let selector = "";
      if (pattern[i] === "=") {
        i += 1;
        selector = `=${readWord()}`;
      } else {
        selector = readWord();
      }
      if (!selector || selector === "=") fail("선택지 이름이 없다");
      skipSpaces();
      if (pattern[i] !== "{") fail(`선택지 ${selector} 뒤에 { 가 없다`);
      i += 1;
      options[selector] = parseParts(type === "plural", true);
      i += 1; // 선택지의 }
    }
    if (!options.other) fail(`${type} 에는 other 가 있어야 한다`);
    return { type: type as "plural" | "select", name, options };
  };

  return parseParts(false, false);
}

/** 문구가 쓰는 매개변수와 종류. */
export function copyVariables(pattern: string): Record<string, CopyVariableKind> {
  const found: Record<string, CopyVariableKind> = {};
  const visit = (parts: CopyPart[]) => {
    for (const part of parts) {
      if (typeof part === "string" || part.type === "pound") continue;
      if (part.type === "value") {
        found[part.name] ??= "value";
        continue;
      }
      found[part.name] = part.type;
      for (const option of Object.values(part.options)) visit(option);
    }
  };
  visit(parseCopy(pattern));
  return found;
}

const pluralRules = new Map<string, Intl.PluralRules>();
const numberFormats = new Map<string, Intl.NumberFormat>();

function pluralCategory(locale: string, n: number): string {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(n);
}

function formatNumber(locale: string, n: number): string {
  let format = numberFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale);
    numberFormats.set(locale, format);
  }
  return format.format(n);
}

function render(parts: CopyPart[], inputs: CopyInputs, locale: string, count: number | null) {
  let out = "";
  for (const part of parts) {
    if (typeof part === "string") out += part;
    else if (part.type === "pound") out += count === null ? "#" : formatNumber(locale, count);
    else if (part.type === "value") out += String(inputs[part.name] ?? "");
    else if (part.type === "plural") {
      const n = Number(inputs[part.name] ?? 0);
      const branch =
        part.options[`=${n}`] ?? part.options[pluralCategory(locale, n)] ?? part.options.other;
      out += render(branch ?? [], inputs, locale, n);
    } else {
      const value = String(inputs[part.name] ?? "");
      out += render(part.options[value] ?? part.options.other ?? [], inputs, locale, count);
    }
  }
  return out;
}

const parsed = new Map<string, CopyPart[]>();

/** 문구 하나를 채운다. */
export function formatCopy(pattern: string, inputs: CopyInputs, locale: string): string {
  let parts = parsed.get(pattern);
  if (!parts) {
    parts = parseCopy(pattern);
    parsed.set(pattern, parts);
  }
  return render(parts, inputs, locale, null);
}

// ─── 문구 표 ────────────────────────────────────────────────────────────────

const bundled = new Map<string, CopyTexts>();
const live = new Map<string, CopyTexts>();
let currentLocale = BASE_COPY_LOCALE;
let version = 0;
const listeners = new Set<() => void>();

function changed() {
  version += 1;
  for (const listener of listeners) listener();
}

/** 빌드에 들어간 카탈로그 사본 (생성 파일이 부른다). */
export function registerBundledCopy(locale: string, texts: CopyTexts): void {
  bundled.set(locale, { ...bundled.get(locale), ...texts });
  changed();
}

export interface RejectedCopy {
  key: string;
  reason: string;
}

/**
 * 문구를 바꿔 쓰지 않아도 되는지 — 키가 있고, 문법이 맞고, 기본 언어 문구에 없는 매개변수를 쓰지 않는다.
 * 서버가 검수 앱의 저장을 받을 때와 앱이 받은 문구를 쓸 때 같은 검사를 한다.
 */
export function checkCopyText(key: string, text: string): string | null {
  const base = bundled.get(BASE_COPY_LOCALE)?.[key];
  if (base === undefined) return "모르는 키";
  let variables: Record<string, CopyVariableKind>;
  try {
    variables = copyVariables(text);
  } catch (error) {
    return error instanceof Error ? error.message : "문법 오류";
  }
  const declared = copyVariables(base);
  for (const [name, kind] of Object.entries(variables)) {
    if (!(name in declared)) return `기본 문구에 없는 매개변수 {${name}}`;
    if (kind === "plural" && declared[name] === "select") return `{${name}} 는 select 다`;
  }
  return null;
}

/**
 * 서버가 내려준 지금 문구 (운영 원본 = DB). 그 언어의 live 표를 통째로 바꾼다. 검사에 걸린 문구는 버리고
 * 돌려준다 (그 키는 사본을 쓴다).
 */
export function setLiveCopy(locale: string, texts: CopyTexts): { rejected: RejectedCopy[] } {
  const accepted: Record<string, string> = {};
  const rejected: RejectedCopy[] = [];
  for (const [key, text] of Object.entries(texts)) {
    const reason = checkCopyText(key, text);
    if (reason === null) accepted[key] = text;
    else rejected.push({ key, reason });
  }
  live.set(locale, accepted);
  changed();
  return { rejected };
}

export function setCopyLocale(locale: string): void {
  if (locale === currentLocale) return;
  currentLocale = locale;
  changed();
}

export function getCopyLocale(): string {
  return currentLocale;
}

/** 문구 표나 언어가 바뀔 때마다 올라간다 (화면이 다시 그릴 때 쓴다, `useSyncExternalStore`). */
export function getCopyVersion(): number {
  return version;
}

export function subscribeCopy(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function lookup(key: string, locale: string): string | undefined {
  return (
    live.get(locale)?.[key] ??
    bundled.get(locale)?.[key] ??
    live.get(BASE_COPY_LOCALE)?.[key] ??
    bundled.get(BASE_COPY_LOCALE)?.[key]
  );
}

/** 키의 문구 (생성된 `m.<키>()` 가 부른다). */
export function copyText(key: string, inputs?: CopyInputs, options?: CopyOptions): string {
  const locale = options?.locale ?? currentLocale;
  const text = lookup(key, locale);
  if (text === undefined) return key;
  try {
    return formatCopy(text, inputs ?? {}, locale);
  } catch {
    // live 문구는 받을 때 검사하므로 오지 않지만, 깨진 문구 대신 사본을 보인다.
    const fallback = bundled.get(BASE_COPY_LOCALE)?.[key];
    return fallback === undefined ? key : formatCopy(fallback, inputs ?? {}, BASE_COPY_LOCALE);
  }
}

/** 테스트 전용 — 표·언어를 처음 상태로. */
export function resetCopyForTests(): void {
  bundled.clear();
  live.clear();
  parsed.clear();
  currentLocale = BASE_COPY_LOCALE;
  version = 0;
  listeners.clear();
}
