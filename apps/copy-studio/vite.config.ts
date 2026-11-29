import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { copyStudioApi } from "./src/server/plugin.ts";

/**
 * 문구 검수 앱 (dev 전용). `pnpm dev` 가 앱(Vite)·API(Next) 와 함께 슬롯 포트 `STUDIO_PORT` (4003+10N) 로 띄운다
 * (scripts/worktree.mjs). 화면은 레포 카탈로그 `packages/copy/messages/ko.json` 을 보고 고치며, 읽고 쓰는 API 는 이
 * dev 서버의 미들웨어다 (`src/server/plugin.ts`) — 빌드한 화면에는 서버가 없어 저장할 수 없다.
 */

const ROOT = import.meta.dirname;

export default defineConfig(() => {
  const port = Number(process.env.STUDIO_PORT ?? 4003);
  const appUrl = `http://localhost:${process.env.PORT ?? port - 2}`;
  return {
    plugins: [react(), copyStudioApi({ repoRoot: resolve(ROOT, "../..") })],
    resolve: {
      alias: {
        "@studio": resolve(ROOT, "src"),
        // 앱의 SEED 스니펫(`@mobile/seed-design/ui/*`)을 그대로 쓴다.
        "@mobile": resolve(ROOT, "../mobile/src"),
        "@seedbook/domain": resolve(ROOT, "../../packages/domain/src"),
      },
      dedupe: ["react", "react-dom", "@seed-design/react"],
    },
    define: {
      "process.env.NODE_ENV": JSON.stringify("development"),
      "import.meta.env.SEEDBOOK_APP_URL": JSON.stringify(appUrl),
    },
    server: { port, strictPort: true, host: true },
  };
});
