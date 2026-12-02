import { decideWebRoute } from "@seedbook/domain/app-routes";
import { app as apiApp } from "@server/app";
import { servePublicFile } from "@server/site/public-files";
import { Hono } from "hono";

/**
 * 운영 웹 서버 하나 (`main.ts` 가 `@hono/node-server` 로 띄운다, 포트 3001 — Caddy 가 넘긴다):
 * - `/api/*`: API 서버(`app.ts`)가 그대로 받는다 (CORS·인증·라우트).
 * - 앱 경로(`/home`·`/accounts/...`, 옛 `/assets`·`/m`·`/admin`): 앱 화면은 네이티브 앱 번들로만 쓴다 (2026-12
 *   모바일 웹 종료) — 앱 설치 안내가 있는 소개 페이지(`/`)로 보낸다. 옛 `/m/terms` 같은 사이트 페이지는 공개 주소로.
 *   규칙은 `apps/mobile/src/lib/device.ts` `decideWebRoute`.
 * - `public/` 파일(아이콘·`/sw.js` kill switch). 그 밖은 404 — 운영 Caddy 가 404 본문을 사이트의 404 페이지로 바꾼다.
 *
 * 소개 사이트(`/`·`/terms`·`/privacy`·`/_site/*`)는 이 서버가 주지 않는다 — 운영 Caddy 가 사이트 빌드 결과를 정적
 * 파일로 준다 (`deploy/caddy/seedbook.caddy`, 배포 `.github/workflows/deploy-site.yml`). dev 는 사이트 dev 서버
 * (`apps/mobile/src/lib/dev-proxy.ts`).
 *
 * 주소를 옮길 때 `Location` 은 경로만 준다 — 앞의 Caddy 와 이 서버 사이는 http 라 절대 주소를 만들면 http 로 내려간다.
 */

export type WebAppOptions = {
  /** 서버의 `public/` (`apps/server/public`). */
  publicDir: string;
  /** `/api/*` 를 받는 앱. 테스트가 바꾼다. */
  api?: { fetch: (request: Request) => Response | Promise<Response> };
};

const PAGE_METHODS = ["GET", "HEAD"];

/**
 * 모든 응답(`/api` 포함)에 붙이는 보안 헤더. 라우트가 이미 정한 값은 그대로 둔다 (`public/` 파일의 nosniff 등).
 * API 응답은 여기서 붙인다. Caddy 가 주는 소개 사이트에는 운영 Caddyfile 이 같은 값을 붙인다
 * (`deploy/caddy/seedbook.caddy`, `test/deploy/caddy-config.test.ts` 가 같은지 본다).
 * CORS·frame·CORP 헤더는 건드리지 않는다 (네이티브 앱이 다른 origin 에서 `/api` 를 부른다, `lib/cors.ts`).
 * HSTS 는 http 응답에서는 브라우저가 무시한다 (dev·Caddy 와 이 서버 사이). 서브도메인은 넣지 않는다.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

export function createWebApp({ publicDir, api = apiApp }: WebAppOptions) {
  const web = new Hono();

  web.use("*", async (c, next) => {
    await next();
    const missing = Object.entries(SECURITY_HEADERS).filter(([name]) => !c.res.headers.has(name));
    if (missing.length === 0) return;
    // fetch 결과·`Response.redirect` 처럼 헤더를 바꾸지 못하는 응답이 있다 — 새 Response 로 감싼다.
    c.res = new Response(c.res.body, c.res);
    for (const [name, value] of missing) c.res.headers.set(name, value);
  });

  web.all("/api/*", (c) => api.fetch(c.req.raw));

  web.all("*", async (c) => {
    if (!PAGE_METHODS.includes(c.req.method)) {
      return c.body(null, 405, { allow: PAGE_METHODS.join(", ") });
    }
    const url = new URL(c.req.url);
    // 끝의 `/` 를 뗀다 (Next 의 기본 동작과 같다 — 308, 검색어는 그대로).
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      return c.redirect(`${url.pathname.replace(/\/+$/, "")}${url.search}`, 308);
    }
    const decision = decideWebRoute(url.pathname);
    if (decision.type === "redirect") return c.redirect(decision.pathname, 307);
    return (await servePublicFile(c.req.raw, publicDir)) ?? c.text("Not Found", 404);
  });

  return web;
}
