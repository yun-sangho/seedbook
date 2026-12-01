import { decideWebRoute } from "@mobile/lib/device";
import { app as apiApp } from "@server/app";
import { servePublicFile } from "@server/site/public-files";
import { serveSite } from "@server/site/static-site";
import { Hono } from "hono";

/**
 * 운영 웹 서버 하나 (`main.ts` 가 `@hono/node-server` 로 띄운다, 포트 3001 — Caddy 가 넘긴다):
 * - `/api/*`: API 서버(`app.ts`)가 그대로 받는다 (CORS·인증·라우트).
 * - 앱 경로(`/home`·`/accounts/...`, 옛 `/assets`·`/m`·`/admin`): 앱 화면은 네이티브 앱 번들로만 쓴다 (2026-12
 *   모바일 웹 종료) — 앱 설치 안내가 있는 소개 페이지(`/`)로 보낸다. 옛 `/m/terms` 같은 사이트 페이지는 공개 주소로.
 *   규칙은 `apps/mobile/src/lib/device.ts` `decideWebRoute`.
 * - `public/` 파일(아이콘·`/sw.js` kill switch), 그 밖은 소개 사이트 빌드 결과(`apps/site/dist`, CSP 는 거기서).
 *
 * 주소를 옮길 때 `Location` 은 경로만 준다 — 앞의 Caddy 와 이 서버 사이는 http 라 절대 주소를 만들면 http 로 내려간다.
 */

export type WebAppOptions = {
  /** 소개 사이트 빌드 결과 (`apps/site/dist`). */
  siteDist: string;
  /** 서버의 `public/` (`apps/server/public`). */
  publicDir: string;
  /** `/api/*` 를 받는 앱. 테스트가 바꾼다. */
  api?: { fetch: (request: Request) => Response | Promise<Response> };
};

const PAGE_METHODS = ["GET", "HEAD"];

export function createWebApp({ siteDist, publicDir, api = apiApp }: WebAppOptions) {
  const web = new Hono();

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
    return (await servePublicFile(c.req.raw, publicDir)) ?? (await serveSite(c.req.raw, siteDist));
  });

  return web;
}
