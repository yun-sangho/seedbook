import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * 소개 사이트 (소개 `/`·이용약관 `/terms`·개인정보처리방침 `/privacy`). Vite + React 이고, 빌드가 페이지마다
 * `renderToString` 으로 HTML 을 미리 그린 뒤 브라우저가 hydrate 한다 (`scripts/prerender.ts`). 약관 본문은
 * 브라우저가 API(`/api/legal/<문서>/versions`)에서 받아 그린다.
 *
 * - 자산(번들·그림·`public/`)은 모두 `/_site/` 아래다 (`base`) — 앱 경로(`/assets` 등)·앱 dev 서버의 모듈 경로와
 *   겹치지 않는다. 페이지 주소(`/`·`/terms/...`)는 그대로.
 * - 개발: `pnpm dev` 가 이 dev 서버를 슬롯 site 포트로 띄우고, 앱 dev 서버(web 포트)가 페이지·`/_site/*` 를
 *   이리로 넘긴다 (`apps/mobile/src/lib/dev-proxy.ts`). 페이지는 요청마다 서버에서 그려 빌드와 같이 hydrate 한다.
 * - 운영: 빌드 결과 `dist/` 를 운영 Caddy 가 정적 파일로 준다 (`deploy/caddy/seedbook.caddy`, 배포 `deploy-site.yml`).
 */

const ROOT = import.meta.dirname;
const SITE_BASE = "/_site/";

/** 개발: 페이지 주소에 서버에서 그린 HTML 을 준다 (빌드의 `scripts/prerender.ts` 와 같은 틀). */
function devPages(): Plugin {
  return {
    name: "seedbook:site-dev-pages",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (url.pathname.startsWith(SITE_BASE) || (req.method !== "GET" && req.method !== "HEAD")) {
          return next();
        }
        try {
          const template = await server.transformIndexHtml(
            url.pathname,
            readFileSync(resolve(ROOT, "index.html"), "utf8")
          );
          const { renderPage, sitePageFor } = (await server.ssrLoadModule(
            "/src/entry-server.tsx"
          )) as typeof import("./src/entry-server");
          const page = sitePageFor(url.pathname);
          res.statusCode = page.kind === "not-found" ? 404 : 200;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(renderPage(template, page));
        } catch (error) {
          server.ssrFixStacktrace(error as Error);
          next(error);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: SITE_BASE,
  plugins: [react(), devPages()],
  resolve: {
    alias: {
      "@site": resolve(ROOT, "src"),
      "@mobile": resolve(ROOT, "../mobile/src"),
      "@seedbook/domain": resolve(ROOT, "../../packages/domain/src"),
    },
    // 앱 코드(apps/mobile/src)와 사이트가 같은 React 를 쓴다.
    dedupe: ["react", "react-dom"],
  },
  // 앱 코드가 읽는 빌드 값 (`apps/mobile/vite.config.ts` 와 같은 이름). 사이트는 번들 앱이 아니라 API 는 같은 origin.
  define:
    mode === "test"
      ? {}
      : {
          "process.env.NODE_ENV": JSON.stringify(
            mode === "production" ? "production" : "development"
          ),
          "process.env.SEEDBOOK_API_BASE_URL": JSON.stringify(""),
          "process.env.SEEDBOOK_APP_BUILD": JSON.stringify(""),
        },
  server: {
    port: Number(process.env.SITE_PORT ?? 4004),
    strictPort: true,
    // 앱 dev 서버가 127.0.0.1 로 넘긴다 (`apps/mobile/vite.config.ts`). 기본은 이 맥에서만 듣는다.
    host: process.env.SEEDBOOK_DEV_LISTEN_HOST || "127.0.0.1",
    // 앱 dev 서버가 넘기는 요청이라 Host 가 web 포트다.
    cors: false,
  },
  build: {
    outDir: "dist",
    // 3D 정원(three)은 정원이 화면에 들어올 때 따로 받는다 (앱과 같은 청크 크기).
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      onwarn(warning, warn) {
        // 앱 코드의 "use client" — Vite 에서는 뜻이 없다.
        if (warning.code === "MODULE_LEVEL_DIRECTIVE") return;
        warn(warning);
      },
    },
  },
  ssr: {
    // SEED 컴포넌트는 자기 CSS 를 import 한다 — Node 가 직접 읽지 못해 Vite 로 변환한다.
    noExternal: [/@seed-design\//, /@karrotmarket\//],
  },
}));
