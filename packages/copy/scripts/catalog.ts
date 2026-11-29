import fs from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compileProject } from "@inlang/paraglide-js";
import messageFormatPlugin from "@inlang/plugin-message-format";
import { type InlangPlugin, loadProjectFromDirectory } from "@inlang/sdk";

/**
 * 문구 카탈로그(`messages/ko.json`) → 생성 파일. `pnpm --filter @seedbook/copy generate` 가 쓰고,
 * `generated.test.ts` 가 레포의 생성 파일이 카탈로그와 같은지 본다.
 *
 * - 앱·소개 사이트: Paraglide 가 만드는 `src/paraglide/` (`import { m } from "@seedbook/copy/messages"`).
 * - 서버와 같이 쓰는 문구(`SERVER_KEY_PREFIXES`): import 없는 `packages/domain/src/copy.generated.ts`.
 *   database 는 tsc(nodenext) 로 CommonJS 를 만들어 node 로 돌리고, domain 의 `.ts` 를 그대로 읽는다 —
 *   Paraglide 생성물(서로 import 하는 `.js`)은 거기서 못 쓴다 (`packages/domain/src/database-imports.test.ts`).
 */

export const PACKAGE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
export const REPO_ROOT = resolve(PACKAGE_ROOT, "../..");
export const CATALOG_PATH = join(PACKAGE_ROOT, "messages/ko.json");
export const PARAGLIDE_DIR = join(PACKAGE_ROOT, "src/paraglide");
export const SERVER_COPY_PATH = join(REPO_ROOT, "packages/domain/src/copy.generated.ts");

/** 서버(푸시)와 앱이 같이 쓰는 문구 — 이 접두사의 키는 domain 의 생성 파일에도 들어간다. */
export const SERVER_KEY_PREFIXES = ["push_", "notify_"] as const;

export type Catalog = Record<string, string>;

/** `{name}` 매개변수. */
const VARIABLE = /\{([A-Za-z_][A-Za-z0-9_]*)\}/g;

export function readCatalog(): Catalog {
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8")) as Record<string, unknown>;
  const catalog: Catalog = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === "$schema") continue;
    if (typeof value !== "string") {
      throw new Error(`${key}: 문구는 문자열만 쓴다 (variants·plural 은 다국어를 붙일 때 정한다)`);
    }
    catalog[key] = value;
  }
  return catalog;
}

export function messageVariables(text: string): string[] {
  return [...new Set([...text.matchAll(VARIABLE)].map((match) => match[1] ?? ""))];
}

export function isServerKey(key: string): boolean {
  return SERVER_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Paraglide 컴파일 결과 — `src/paraglide/` 아래 상대 경로 → 내용. */
export async function compileParaglide(): Promise<Record<string, string>> {
  const project = await loadProjectFromDirectory({
    path: join(PACKAGE_ROOT, "project.inlang"),
    fs,
    // 설정의 `modules`(CDN URL) 대신 설치한 플러그인을 넘긴다 — 생성·테스트가 네트워크 없이 돈다.
    // 플러그인 타입은 자기 설정 타입을 달고 있어 SDK 의 기본 타입과 맞지 않는다.
    providePlugins: [messageFormatPlugin as unknown as InlangPlugin],
  });
  try {
    const errors = await project.errors.get();
    if (errors.length > 0) throw new AggregateError(errors, "inlang 프로젝트를 읽지 못했다");
    return await compileProject({
      project,
      compilerOptions: {
        outputStructure: "locale-modules",
        // 한국어 하나. 언어를 고르는 길(쿠키·URL 등)은 다국어를 붙일 때 정한다.
        strategy: ["baseLocale"],
        // 언어가 하나라 컴파일 때 정해 둔다 — 문구 함수가 런타임의 언어 찾기(URL·저장소 읽기)를 부르지 않아
        // 번들에서 빠진다.
        experimentalStaticLocale: '"ko"',
        emitTsDeclarations: true,
        emitGitIgnore: false,
        emitPrettierIgnore: false,
        emitReadme: false,
      },
    });
  } finally {
    await project.close();
  }
}

function templateLiteral(text: string): string {
  const escaped = text.replace(/[`\\]/g, "\\$&").replace(/\$\{/g, "\\${");
  return `\`${escaped.replace(VARIABLE, (_, name: string) => `\${inputs.${name}}`)}\``;
}

/** 서버와 같이 쓰는 문구 — import 없는 TS 파일 하나. */
export function serverCopySource(catalog: Catalog): string {
  const lines = [
    "// 생성 파일 — 고치지 않는다. 원본은 packages/copy/messages/ko.json,",
    "// `pnpm --filter @seedbook/copy generate` 로 다시 만든다 (packages/copy/scripts/catalog.ts).",
    "// database(CJS)·stock-crawler 가 node 로 바로 읽으므로 다른 모듈을 import 하지 않는다.",
    "",
  ];
  for (const [key, text] of Object.entries(catalog)) {
    if (!isServerKey(key)) continue;
    const variables = messageVariables(text);
    const params =
      variables.length === 0
        ? ""
        : `inputs: { ${variables.map((name) => `${name}: string | number`).join("; ")} }`;
    const body = variables.length === 0 ? JSON.stringify(text) : templateLiteral(text);
    lines.push(`/** ${text.replace(/\*\//g, "*\\/")} */`);
    lines.push(`export const ${key} = (${params}): string => ${body};`, "");
  }
  return lines.join("\n");
}

/** 레포에 있어야 할 생성 파일 전부 — 절대 경로 → 내용. */
export async function buildOutputs(): Promise<Map<string, string>> {
  const outputs = new Map<string, string>();
  for (const [path, content] of Object.entries(await compileParaglide())) {
    outputs.set(join(PARAGLIDE_DIR, path), content);
  }
  outputs.set(SERVER_COPY_PATH, serverCopySource(readCatalog()));
  return outputs;
}
