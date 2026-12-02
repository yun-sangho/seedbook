#!/usr/bin/env node
// dev 서버: `src/server.ts` 를 슬롯 API 포트(`API_PORT`)에 띄우고, 서버가 불러온 파일(`src/`·database·domain·
// 서버가 쓰는 앱 코드 몇 개)이 바뀌면 닫고 다시 띄운다. 앱 dev 서버(Vite, web 포트)가 `/api` 를 여기로 넘긴다.
//   pnpm --filter @seedbook/server dev   (루트 `pnpm dev` 가 같이 띄운다 — scripts/worktree.mjs env server)
// 소개 사이트·`public/` 는 dev 에서 앱 dev 서버·사이트 dev 서버가 맡는다 (이 서버는 소개 사이트를 주지 않는다).
import { resolve } from "node:path";
import { createServerLoader, loadLocalEnv, SERVER_ROOT } from "./server-loader.mjs";

loadLocalEnv();

const ENTRY = resolve(SERVER_ROOT, "src/server.ts");
// dev 전용 라우트(개발용 빠른 로그인 등)는 dev 서버만 붙인다 — 운영 서버(`src/main.ts`)는 이 파일을 쓰지 않는다.
const DEV_ROUTES = resolve(SERVER_ROOT, "src/dev-routes.ts");
const RESTART_DELAY_MS = 100;
const port = Number(process.env.API_PORT || process.env.PORT || 4002);
// 기본은 이 맥에서만 듣는다. 실기기가 붙어야 할 때만 SEEDBOOK_DEV_LISTEN_HOST=0.0.0.0 (scripts/worktree-lib.mjs).
const hostname = process.env.SEEDBOOK_DEV_LISTEN_HOST || "127.0.0.1";

const loader = await createServerLoader({ watch: true });

/** @type {{ close(options?: { force?: boolean }): Promise<void> } | null} */
let handle = null;

async function start() {
  try {
    const { startServer } = await loader.ssrLoadModule(ENTRY);
    const { createDevApi } = await loader.ssrLoadModule(DEV_ROUTES);
    handle = await startServer({
      port,
      hostname,
      publicDir: resolve(SERVER_ROOT, "public"),
      api: createDevApi(),
    });
    console.log(`[server] API http://${hostname}:${port}`);
  } catch (error) {
    loader.ssrFixStacktrace(error);
    console.error("[server] failed to start — fix the code and save to retry\n", error);
  }
}

let timer = null;
let restarting = Promise.resolve();
/** 바뀐 파일이 서버가 불러온 모듈일 때만 다시 띄운다 (앱 화면 코드를 고칠 때마다 API 가 끊기지 않게). */
function onChange(file) {
  const loaded = loader.moduleGraph.getModulesByFile(file);
  if (!loaded?.size && handle) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    restarting = restarting.then(async () => {
      console.log(
        `[server] ${file.replace(`${resolve(SERVER_ROOT, "../..")}/`, "")} changed, restarting`
      );
      await handle?.close({ force: true });
      handle = null;
      loader.moduleGraph.invalidateAll();
      await start();
    });
  }, RESTART_DELAY_MS);
}
loader.watcher.on("change", onChange);
loader.watcher.on("add", onChange);

await start();

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await handle?.close({ force: true });
  await loader.close();
  process.exit(0);
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
