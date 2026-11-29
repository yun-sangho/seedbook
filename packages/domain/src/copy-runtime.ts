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
/** 검수 앱이 고치는 중인 문구 (dev 전용 미리보기, 지금 언어). live 보다 앞선다. */
const preview = new Map<string, string>();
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

/** 문법 오류면 그 메시지, 아니면 매개변수. */
function variablesOrError(text: string): Record<string, CopyVariableKind> | string {
  try {
    return copyVariables(text);
  } catch (error) {
    return error instanceof Error ? error.message : "문법 오류";
  }
}

/** `text` 가 `base` 에 없는 매개변수를 쓰거나 종류를 바꾸면 그 이유. */
function extraVariable(
  declared: Record<string, CopyVariableKind>,
  variables: Record<string, CopyVariableKind>
): string | null {
  for (const [name, kind] of Object.entries(variables)) {
    if (!(name in declared)) return `기본 문구에 없는 매개변수 {${name}}`;
    if (kind === "plural" && declared[name] === "select") return `{${name}} 는 select 다`;
  }
  return null;
}

/**
 * 문구를 바꿔 쓰지 않아도 되는지 — 키가 있고, 문법이 맞고, 기본 언어 문구에 없는 매개변수를 쓰지 않는다.
 * 앱이 받은 지금 문구(서버)를 쓸 때 검사한다. 매개변수를 덜 쓰는 문구는 받는다 (코드가 넘긴 값을 안 쓸 뿐).
 */
export function checkCopyText(key: string, text: string): string | null {
  const base = bundled.get(BASE_COPY_LOCALE)?.[key];
  if (base === undefined) return "모르는 키";
  const variables = variablesOrError(text);
  if (typeof variables === "string") return variables;
  return extraVariable(copyVariables(base), variables);
}

/**
 * 카탈로그(기본 언어) 문구 자체를 고칠 때 — `checkCopyText` 보다 엄격하다. 생성된 `m.<키>()` 의 매개변수
 * 타입이 문구에서 나오므로, 매개변수를 빼거나 종류를 바꾸면 그 키를 부르는 코드가 깨진다. 그래서
 * `declared` (코드가 지금 넘기는 문구) 와 매개변수 이름·종류가 같아야 한다. 검수 앱의 저장이 쓴다.
 */
export function checkCopyEdit(declared: string, text: string): string | null {
  const variables = variablesOrError(text);
  if (typeof variables === "string") return variables;
  const declaredVariables = copyVariables(declared);
  const extra = extraVariable(declaredVariables, variables);
  if (extra) return extra;
  for (const [name, kind] of Object.entries(declaredVariables)) {
    if (!(name in variables)) return `매개변수 {${name}} 가 빠졌다`;
    if (variables[name] !== kind) return `{${name}} 의 종류가 바뀌었다`;
  }
  return null;
}

/** 빌드에 들어간 사본만 (서버 문구 제외). 그 언어의 사본이 없으면 null. `/api/copy` 가 내려준다. */
export function bundledCopy(locale: string): CopyTexts | null {
  return bundled.get(locale) ?? null;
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

/**
 * 미리보기 — 검수 앱(dev)이 고치는 중인 문구를 이 화면에서 바로 보인다 (`components/dev-tools` 의 다리가 부른다).
 * 앱이 쓸 수 없는 문구(`checkCopyText`)면 받지 않고 그 이유를 돌려준다.
 */
export function setCopyPreview(key: string, text: string): string | null {
  const reason = checkCopyText(key, text);
  if (reason !== null) return reason;
  preview.set(key, text);
  changed();
  return null;
}

export function clearCopyPreview(): void {
  if (preview.size === 0) return;
  preview.clear();
  changed();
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
    preview.get(key) ??
    live.get(locale)?.[key] ??
    bundled.get(locale)?.[key] ??
    live.get(BASE_COPY_LOCALE)?.[key] ??
    bundled.get(BASE_COPY_LOCALE)?.[key]
  );
}

let renderTracker: ((key: string, text: string) => void) | null = null;

/**
 * 키를 채울 때마다 그 키와 채운 문구를 알린다 — 검수 앱(dev)의 미리보기가 "지금 화면에 보이는 문구" 를 찾을 때 쓴다
 * (`components/dev-tools/copy-preview-bridge.tsx`). null 이면 끈다.
 */
export function trackCopyRenders(tracker: ((key: string, text: string) => void) | null): void {
  renderTracker = tracker;
}

function formatted(key: string, inputs: CopyInputs | undefined, locale: string): string {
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

/** 키의 문구 (생성된 `m.<키>()` 가 부른다). */
export function copyText(key: string, inputs?: CopyInputs, options?: CopyOptions): string {
  const result = formatted(key, inputs, options?.locale ?? currentLocale);
  renderTracker?.(key, result);
  return result;
}

/** 테스트 전용 — 표·언어를 처음 상태로. */
export function resetCopyForTests(): void {
  bundled.clear();
  live.clear();
  preview.clear();
  parsed.clear();
  renderTracker = null;
  currentLocale = BASE_COPY_LOCALE;
  version = 0;
  listeners.clear();
}
