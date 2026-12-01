/**
 * 앱 dev 서버(Vite, `vite.config.ts`)가 다른 dev 서버로 넘기는 규칙. 브라우저는 Vite 포트 하나만 열고, Vite 가 직접
 * 답하는 경로(아래 `VITE_PATH`)와 앱 경로(`/home`·`/accounts/...` 등, SPA) 밖은
 * - 소개 사이트(apps/site dev 서버): 소개(`/`)·약관(`/terms`·`/privacy` 와 버전 주소)·사이트 자산과 그 HMR(`/_site/*`)
 * - Next(apps/web dev): 그 밖 모두 — `/api`, `/dev/*` 페이지와 그 `/_next/*` 청크, 아이콘 등
 *
 * 순수 함수만 둔다 (vite.config.ts 와 테스트가 함께 쓴다).
 */

/** Vite 가 직접 답하는 경로 (모듈·HMR 클라이언트·deps·빌드 번들 폴더·index.html). */
const VITE_PATH = /^\/(@|src\/|node_modules\/|_app\/|index\.html$|__)/;

export function isVitePath(pathname: string): boolean {
  return VITE_PATH.test(pathname);
}

/**
 * Next dev 의 HMR websocket. Next 16 (Turbopack) 은 `/_next/hmr`, webpack 은 `/_next/webpack-hmr` 다.
 * 이 연결이 열리지 않으면 Turbopack dev 페이지는 hydrate 되지 않는다 (서버 HTML 만 보이고 캔버스·버튼이
 * 동작하지 않는다).
 */
const NEXT_HMR_WEBSOCKET = "^/_next/(webpack-)?hmr(\\?|$)";

/**
 * 소개 사이트 dev 서버가 답하는 경로 (`apps/site/src/pages.ts` 의 페이지와 `SITE_BASE`). 사이트 HMR websocket 은
 * `/_site/` 라 그 규칙만 websocket 도 넘긴다 — 소개(`/`) 규칙이 websocket 을 넘기면 Vite 자기 HMR(`/?token=…`)과 겹친다.
 */
const SITE_ASSETS = "^/_site/";
const SITE_LEGAL_PAGES = "^/(terms|privacy)(/[^/?]*)?(\\?|$)";
const SITE_HOME = "^/(\\?|$)";

export type DevProxyRoute = { target: string; ws?: boolean };

/**
 * Vite `server.proxy` 설정. 키 순서가 우선순위다 — websocket upgrade 는 `ws` 인 규칙만 넘긴다. Vite 자기 HMR
 * websocket(`/?token=…`)은 Vite 가 먼저 받는다 (Vite 는 HMR 이 아닌 upgrade 만 proxy 로 넘긴다). 사이트 HMR 은
 * `/_site/` 다.
 */
export function devProxyRoutes(
  apiTarget: string,
  siteTarget: string
): Record<string, DevProxyRoute> {
  return {
    [SITE_ASSETS]: { target: siteTarget, ws: true },
    [SITE_LEGAL_PAGES]: { target: siteTarget },
    [SITE_HOME]: { target: siteTarget },
    [NEXT_HMR_WEBSOCKET]: { target: apiTarget, ws: true },
    [`^(?!${VITE_PATH.source.slice(1)}).*`]: { target: apiTarget },
  };
}
