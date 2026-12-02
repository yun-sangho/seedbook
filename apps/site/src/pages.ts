import { type LegalDocumentId, parseLegalDocumentHref } from "@mobile/lib/legal-documents";

/**
 * 소개 사이트의 페이지와 주소. 빌드가 페이지마다 HTML 하나를 미리 그리고(`scripts/prerender.ts`), 서버는 주소를
 * 보고 그 파일을 준다 (운영 Caddy `deploy/caddy/seedbook.caddy` — 같은 규칙인지 `apps/server/test/deploy/caddy-config.test.ts`). 약관의 버전 주소(`/terms/<버전>`)는 버전이 서버에
 * 있으니 문서의 HTML 하나가 모두 받고, 버전은 브라우저가 고른다 (`legal-page.tsx`).
 *
 * 이 모듈은 서버 테스트도 import 하므로 화면 코드를 import 하지 않는다.
 */
export type SitePage =
  | { kind: "home" }
  | { kind: "legal"; document: LegalDocumentId; version?: string }
  | { kind: "not-found" };

/** 사이트 자산(빌드 번들·그림)의 주소 앞부분 — 앱 경로(`/assets` 등)와 겹치지 않는다 (`vite.config.ts` `base`). */
export const SITE_BASE = "/_site/";

/** 주소 → 페이지. 사이트에 없는 주소는 `not-found`. */
export function sitePageFor(pathname: string): SitePage {
  if (pathname === "/") return { kind: "home" };
  const legal = parseLegalDocumentHref(pathname);
  if (legal) return { kind: "legal", ...legal };
  return { kind: "not-found" };
}

/** 빌드가 미리 그리는 HTML (`dist/` 안 이름) — 페이지 하나에 파일 하나. 약관은 버전 없이 문서마다 하나. */
export const SITE_HTML_FILES = {
  home: "index.html",
  terms: "terms.html",
  privacy: "privacy.html",
  "not-found": "404.html",
} as const satisfies Record<"home" | LegalDocumentId | "not-found", string>;

/** 이 페이지를 담은 HTML 파일 이름. */
export function siteHtmlFile(page: SitePage): string {
  return page.kind === "legal" ? SITE_HTML_FILES[page.document] : SITE_HTML_FILES[page.kind];
}

/** 미리 그릴 페이지 — HTML 파일마다 하나. */
export const PRERENDERED_PAGES: readonly SitePage[] = [
  { kind: "home" },
  { kind: "legal", document: "terms" },
  { kind: "legal", document: "privacy" },
  { kind: "not-found" },
];
