// 서버 코드(`src/`, `@seedbook/database`·`@mobile/*`·`@site/*` 소스)를 Vite 의 SSR 모듈 로더로 불러온다 — vitest 와
// 같은 별칭·변환을 쓴다. tsx 로 직접 돌리면 database 패키지 소스가 CommonJS 로 읽혀 이름 있는 import 가 깨진다.
// `run-server-script.mjs` (한 번 돌리는 스크립트)와 `dev-server.mjs` (dev 서버, 바뀌면 다시 띄운다)가 쓴다.
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseEnv } from "node:util";
// vite 는 vitest 를 거쳐 쓴다 (apps/server 에서 바로 보이는 의존성이 아니다).
import { createViteServer } from "vitest/node";

export const SERVER_ROOT = resolve(import.meta.dirname, "..");

/** 레포 루트의 로컬 환경 파일 — 앞에 있는 것이 이긴다 (옛 Next dev 와 같은 순서). */
const LOCAL_ENV_FILES = [".env.development.local", ".env.local", ".env.development", ".env"];

/**
 * dev 서버가 루트의 로컬 환경 파일을 읽는다 (예전에는 Next 가 읽었다): 이미 있는 환경변수(슬롯 `DATABASE_URL`·
 * `BETTER_AUTH_URL` 등, `scripts/worktree.mjs env`)는 덮어쓰지 않고, 값 안의 `${NAME}` 은 환경변수·파일 값으로 채운다.
 * @param {NodeJS.ProcessEnv} env
 */
export function loadLocalEnv(env = process.env) {
  /** @type {Record<string, string>} */
  const loaded = {};
  for (const name of LOCAL_ENV_FILES) {
    const file = resolve(SERVER_ROOT, "../..", name);
    if (!existsSync(file)) continue;
    for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
      if (!(key in loaded)) loaded[key] = value;
    }
  }
  /** @param {string} value */
  const expand = (value) =>
    value.replace(/\$\{(\w+)\}|\$(\w+)/g, (_, braced, bare) => {
      const name = braced ?? bare;
      return env[name] ?? loaded[name] ?? "";
    });
  for (const [key, value] of Object.entries(loaded)) {
    if (env[key] === undefined) env[key] = expand(value);
  }
}

/** vitest 처럼 소스 모듈마다 `__dirname`·`__filename` 을 둔다 (database 패키지 소스는 CommonJS 로 쓴다). */
const commonJsPaths = {
  name: "seedbook:commonjs-paths",
  transform(code, id) {
    if (id.includes("/node_modules/") || !/\b__(dirname|filename)\b/.test(code)) return null;
    const file = id.split("?")[0];
    return `const __dirname = ${JSON.stringify(dirname(file))}, __filename = ${JSON.stringify(file)};\n${code}`;
  },
};

/**
 * @param {{ watch?: boolean }} options `watch` 면 불러온 파일을 지켜본다 (`server.watcher`).
 */
export function createServerLoader({ watch = false } = {}) {
  return createViteServer({
    root: SERVER_ROOT,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    plugins: [commonJsPaths],
    server: { middlewareMode: true, hmr: false, ws: false, ...(watch ? {} : { watch: null }) },
    resolve: {
      alias: {
        "@server": resolve(SERVER_ROOT, "src"),
        "@test": resolve(SERVER_ROOT, "test"),
        "@mobile": resolve(SERVER_ROOT, "../mobile/src"),
        "@site": resolve(SERVER_ROOT, "../site/src"),
        "@seedbook/database": resolve(SERVER_ROOT, "../../packages/database/src"),
        "@seedbook/domain": resolve(SERVER_ROOT, "../../packages/domain/src"),
      },
    },
  });
}
