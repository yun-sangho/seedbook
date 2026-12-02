import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildSiteContentSecurityPolicy } from "@mobile/lib/csp";
import { LEGAL_DOCUMENTS } from "@mobile/lib/legal-documents";
import { SECURITY_HEADERS } from "@server/web";
import { SITE_BASE, SITE_HTML_FILES, siteHtmlFile, sitePageFor } from "@site/pages";
import { describe, expect, it } from "vitest";

// 운영 Caddy 예시(deploy/caddy/seedbook.caddy)는 소개 사이트를 정적 파일로 준다 — 서버가 주던 때와 같은 주소·CSP·
// 보안 헤더여야 한다. 운영 Caddyfile 은 손으로 반영하니 코드가 바뀌면 이 테스트가 예시를 고치라고 알린다.
// 실제 Caddy 로 돌린 결과(주소별 상태·헤더)는 PR 본문.

const CADDYFILE = readFileSync(
  resolve(__dirname, "../../../../deploy/caddy/seedbook.caddy"),
  "utf8"
);

/** `map {path} {site_page}` 의 줄들 → 주소 패턴과 HTML. */
function sitePageMap(): Array<{ match: (path: string) => boolean; file: string }> {
  const block = /map \{path\} \{site_page\} \{\n([\s\S]*?)\n\s*\}/.exec(CADDYFILE)?.[1] ?? "";
  return block
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("default"))
    .map((line) => {
      const [pattern = "", file = ""] = line.split(/\s+/);
      if (pattern.startsWith("~")) {
        const regex = new RegExp(pattern.slice(1));
        return { match: (path: string) => regex.test(path), file };
      }
      return { match: (path: string) => path === pattern, file };
    });
}

/** Caddy 가 이 주소에 줄 HTML (`/_site/<파일>`), 사이트 페이지가 아니면 null. */
function caddyPageFile(path: string): string | null {
  return sitePageMap().find(({ match }) => match(path))?.file ?? null;
}

/** 사이트 코드가 이 주소에 주는 HTML. */
function sitePageFile(path: string): string | null {
  const page = sitePageFor(path);
  return page.kind === "not-found" ? null : `${SITE_BASE}${siteHtmlFile(page)}`;
}

/** `header` 블록에 이 이름·값이 있는 횟수. */
function headerCount(name: string, value: string): number {
  const line = new RegExp(
    `^\\s*${name}\\s+"${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s*$`,
    "gim"
  );
  return CADDYFILE.match(line)?.length ?? 0;
}

describe("deploy/caddy/seedbook.caddy", () => {
  it.each([
    "/",
    "/terms",
    "/terms/2026-11-25",
    "/privacy",
    "/privacy/2026-12-02",
    ...LEGAL_DOCUMENTS.map((document) => document.href),
    "/terms/",
    "/terms/a/b",
    "/terms/.hidden",
    "/termsx",
    "/home",
    "/m/terms",
    "/nope",
    "/api/health",
    "/_site/index.html",
  ])("serves the same page as the site code for %s", (path) => {
    expect(caddyPageFile(path)).toBe(sitePageFile(path));
  });

  it("serves the 404 page the site builds", () => {
    expect(CADDYFILE).toContain(`rewrite * ${SITE_BASE}${SITE_HTML_FILES["not-found"]}`);
    expect(CADDYFILE).toContain(`@notFoundPage file ${SITE_BASE}${SITE_HTML_FILES["not-found"]}`);
  });

  it("sends the site's content security policy on pages and the 404 page", () => {
    expect(headerCount("Content-Security-Policy", buildSiteContentSecurityPolicy())).toBe(2);
  });

  it.each(Object.entries(SECURITY_HEADERS))(
    "sends the server's %s header on site responses and the 404 page",
    (name, value) => {
      expect(headerCount(name, value)).toBe(2);
    }
  );

  it("caches hashed bundles for a year, other site files for an hour, pages not at all", () => {
    expect(CADDYFILE).toContain(
      `@hashed path ${SITE_BASE}assets/*\n\t\theader @hashed Cache-Control "public, max-age=31536000, immutable"`
    );
    expect(CADDYFILE).toContain(
      `@unhashed not path ${SITE_BASE}assets/*\n\t\theader @unhashed Cache-Control "public, max-age=3600"`
    );
    expect(CADDYFILE).toContain('header Cache-Control "no-cache"\n\t\trewrite * {site_page}');
  });
});
