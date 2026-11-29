import fs from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BASE_COPY_LOCALE,
  type CopyVariableKind,
  copyVariables,
} from "@seedbook/domain/copy-runtime";

/**
 * 문구 카탈로그(`messages/<locale>.json`) → 생성 파일. `pnpm --filter @seedbook/copy generate` 가 쓰고,
 * `generated.test.ts` 가 레포의 생성 파일이 카탈로그와 같은지 본다.
 *
 * - `messages/ko.json` (기본 언어): 키 정의와 처음 문구. 키마다 타입이 있는 함수 `m.<키>(매개변수)` 를
 *   `packages/domain/src/copy.generated.ts` 에 만들고, 문구 사본을 런타임에 등록한다.
 * - 다른 언어 `messages/<locale>.json`: 기본 언어에 있는 키만, 기본 문구에 있는 매개변수만 쓴다 (빠진 키는 기본
 *   언어로 보인다). `copy.<locale>.generated.ts` 로 사본을 만든다 — 그 언어를 쓰는 쪽이 import 한다.
 * - 문구 형식과 찾는 순서(서버가 내려준 지금 문구 → 사본)는 `@seedbook/domain/copy-runtime`.
 *
 * 생성 파일은 domain 에 둔다 — 앱·소개 사이트·서버(database CJS·stock-crawler)가 모두 이미 읽는 곳이다.
 */

export const PACKAGE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
export const REPO_ROOT = resolve(PACKAGE_ROOT, "../..");
export const MESSAGES_DIR = join(PACKAGE_ROOT, "messages");
export const DOMAIN_SRC = join(REPO_ROOT, "packages/domain/src");
export const GENERATED_PATH = join(DOMAIN_SRC, "copy.generated.ts");

export type Catalog = Record<string, string>;
export type Catalogs = Record<string, Catalog>;

const LOCALE = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

export function localeFilePath(locale: string): string {
  return join(DOMAIN_SRC, `copy.${locale}.generated.ts`);
}

export function readCatalogs(dir = MESSAGES_DIR): Catalogs {
  const catalogs: Catalogs = {};
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith(".json"))) {
    const locale = basename(file, ".json");
    if (!LOCALE.test(locale)) throw new Error(`${file}: 파일 이름은 언어 코드 (ko.json, en.json)`);
    const raw = JSON.parse(fs.readFileSync(join(dir, file), "utf8")) as Record<string, unknown>;
    const catalog: Catalog = {};
    for (const [key, value] of Object.entries(raw)) {
      if (key === "$schema") continue;
      if (typeof value !== "string") throw new Error(`${locale}/${key}: 문구는 문자열`);
      catalog[key] = value;
    }
    catalogs[locale] = catalog;
  }
  if (!catalogs[BASE_COPY_LOCALE]) throw new Error(`${BASE_COPY_LOCALE}.json 이 없다`);
  return catalogs;
}

/** 카탈로그 검사 — 문법, 다른 언어의 키·매개변수. 문제 목록 (없으면 빈 배열). */
export function catalogProblems(catalogs: Catalogs): string[] {
  const problems: string[] = [];
  const base = catalogs[BASE_COPY_LOCALE] ?? {};
  const declared = new Map<string, Record<string, CopyVariableKind>>();
  for (const [key, text] of Object.entries(base)) {
    try {
      declared.set(key, copyVariables(text));
    } catch (error) {
      problems.push(`${BASE_COPY_LOCALE}/${key}: ${(error as Error).message}`);
    }
  }
  for (const [locale, catalog] of Object.entries(catalogs)) {
    if (locale === BASE_COPY_LOCALE) continue;
    for (const [key, text] of Object.entries(catalog)) {
      const baseVariables = declared.get(key);
      if (!baseVariables) {
        problems.push(`${locale}/${key}: ${BASE_COPY_LOCALE}.json 에 없는 키`);
        continue;
      }
      try {
        for (const name of Object.keys(copyVariables(text))) {
          if (!(name in baseVariables))
            problems.push(`${locale}/${key}: 기본 문구에 없는 {${name}}`);
        }
      } catch (error) {
        problems.push(`${locale}/${key}: ${(error as Error).message}`);
      }
    }
  }
  return problems;
}

const HEADER = [
  "// 생성 파일 — 고치지 않는다. 원본은 packages/copy/messages/*.json,",
  "// `pnpm --filter @seedbook/copy generate` 로 다시 만든다 (packages/copy/scripts/catalog.ts).",
];

const INPUT_TYPE: Record<CopyVariableKind, string> = {
  value: "CopyValue",
  plural: "number",
  select: "string",
};

function docComment(text: string): string {
  return `/** ${text.replace(/\*\//g, "*\\/").replace(/\n/g, " ")} */`;
}

/** 기본 언어 — 키마다 함수와 사본 등록. */
export function baseSource(catalog: Catalog): string {
  const keys = Object.keys(catalog).sort();
  const lines = [
    ...HEADER,
    "// database(CJS)·stock-crawler 가 node 로 바로 읽는다 — import 는 같은 패키지 이름(@seedbook/domain/…)으로만.",
    "",
    'import { type CopyOptions, type CopyValue, copyText, registerBundledCopy } from "@seedbook/domain/copy-runtime";',
    "",
    `registerBundledCopy(${JSON.stringify(BASE_COPY_LOCALE)}, {`,
    ...keys.map((key) => `  ${key}: ${JSON.stringify(catalog[key])},`),
    "});",
    "",
    "/** 문구 — `m.<키>(매개변수)`. 지금 언어의 지금 문구(서버) → 사본 순으로 찾는다. */",
    "export const m = {",
  ];
  for (const key of keys) {
    const text = catalog[key] ?? "";
    const variables = Object.entries(copyVariables(text));
    lines.push(`  ${docComment(text)}`);
    if (variables.length === 0) {
      lines.push(
        `  ${key}: (inputs?: Record<string, never>, options?: CopyOptions): string =>`,
        `    copyText(${JSON.stringify(key)}, inputs, options),`
      );
    } else {
      const type = variables.map(([name, kind]) => `${name}: ${INPUT_TYPE[kind]}`).join("; ");
      lines.push(
        `  ${key}: (inputs: { ${type} }, options?: CopyOptions): string =>`,
        `    copyText(${JSON.stringify(key)}, inputs, options),`
      );
    }
  }
  lines.push("};", "", "export type CopyKey = keyof typeof m;", "");
  return lines.join("\n");
}

/** 다른 언어 — 사본 등록만. */
export function localeSource(locale: string, catalog: Catalog): string {
  const keys = Object.keys(catalog).sort();
  return [
    ...HEADER,
    `// 이 언어를 쓰는 쪽이 import 하면 사본이 등록된다. 빠진 키는 ${BASE_COPY_LOCALE} 로 보인다.`,
    "",
    'import { registerBundledCopy } from "@seedbook/domain/copy-runtime";',
    "",
    `registerBundledCopy(${JSON.stringify(locale)}, {`,
    ...keys.map((key) => `  ${key}: ${JSON.stringify(catalog[key])},`),
    "});",
    "",
  ].join("\n");
}

/** 레포에 있어야 할 생성 파일 전부 — 절대 경로 → 내용. */
export function buildOutputs(catalogs: Catalogs = readCatalogs()): Map<string, string> {
  const problems = catalogProblems(catalogs);
  if (problems.length > 0) throw new Error(`카탈로그 문제:\n${problems.join("\n")}`);
  const outputs = new Map<string, string>();
  outputs.set(GENERATED_PATH, baseSource(catalogs[BASE_COPY_LOCALE] ?? {}));
  for (const [locale, catalog] of Object.entries(catalogs)) {
    if (locale !== BASE_COPY_LOCALE)
      outputs.set(localeFilePath(locale), localeSource(locale, catalog));
  }
  return outputs;
}

/** 지금 레포에 있는 언어별 생성 파일 (지운 언어의 파일을 찾을 때). */
export function existingLocaleFiles(): string[] {
  return fs
    .readdirSync(DOMAIN_SRC)
    .filter((name) => /^copy\.[a-z]{2,3}(?:-[A-Z]{2})?\.generated\.ts$/.test(name))
    .map((name) => join(DOMAIN_SRC, name));
}

/** 생성 파일을 카탈로그에 맞춘다 — 바뀐 파일만 쓰고, 지운 언어의 파일은 지운다. 쓴(지운) 파일 목록. */
export function writeGeneratedFiles(catalogs: Catalogs = readCatalogs()): string[] {
  const outputs = buildOutputs(catalogs);
  const touched: string[] = [];
  for (const path of existingLocaleFiles()) {
    if (!outputs.has(path)) {
      fs.rmSync(path);
      touched.push(path);
    }
  }
  for (const [path, content] of outputs) {
    if (fs.existsSync(path) && fs.readFileSync(path, "utf8") === content) continue;
    fs.writeFileSync(path, content);
    touched.push(path);
  }
  return touched;
}
