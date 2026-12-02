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

/** 접근 로그 `log { … }` 블록 (사이트 블록 안 첫 번째). */
function accessLogBlock(): string {
  return /\n\tlog \{\n([\s\S]*?)\n\t\}\n/.exec(CADDYFILE)?.[1] ?? "";
}

/** `output file … { … }` 안의 `<이름> <값>` 설정. */
function rollOption(name: string): string | null {
  return new RegExp(`^\\s*${name}\\s+(\\S+)\\s*$`, "m").exec(accessLogBlock())?.[1] ?? null;
}

const MIB = 1024 * 1024;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function bytes(size: string | null): number {
  const match = /^(\d+)MiB$/.exec(size ?? "");
  return match ? Number(match[1]) * MIB : Number.NaN;
}

function hours(duration: string | null): number {
  const match = /^(\d+)h$/.exec(duration ?? "");
  return match ? Number(match[1]) * HOUR_MS : Number.NaN;
}

describe("access log (개인정보처리방침: IP·로그인 토큰 없음, 요청 기록 30일)", () => {
  it("writes to its own file under /var/log/caddy", () => {
    expect(accessLogBlock()).toMatch(
      /^\t\toutput file \/var\/log\/caddy\/seedbook-access\.log \{$/m
    );
  });

  it("caps the disk it can use (size × (kept files + the current one))", () => {
    const size = bytes(rollOption("roll_size"));
    const keep = Number(rollOption("roll_keep"));
    expect(Number.isInteger(keep) && keep > 0).toBe(true);
    expect(size * (keep + 1)).toBeLessThanOrEqual(512 * MIB);
  });

  it("deletes every line within 30 days (daily files kept less than 30 days)", () => {
    // 지난 파일은 roll_keep_for 뒤에 지워지고, 지금 파일은 roll_interval 마다 지난 파일이 된다 —
    // 한 줄이 남는 가장 긴 시간은 둘을 더한 것이다. roll_interval 이 없으면 지금 파일이 몇 달 갈 수 있다.
    const longest = hours(rollOption("roll_interval")) + hours(rollOption("roll_keep_for"));
    expect(longest).toBeLessThanOrEqual(30 * DAY_MS);
  });

  it.each([
    "request>remote_ip",
    "request>remote_port",
    "request>client_ip",
    "request>headers",
    "request>tls",
    "resp_headers",
    "user_id",
  ])(
    "deletes %s (IP, Authorization·Cookie·X-Forwarded-For, Set-Cookie·set-auth-token)",
    (field) => {
      expect(accessLogBlock()).toMatch(new RegExp(`^\\s*${field} delete$`, "m"));
    }
  );

  it("hides every query value, so login callback codes are not kept", () => {
    const line = /^\s*request>uri regexp "(.+)" "(.+)"$/m.exec(accessLogBlock());
    expect(line).not.toBeNull();
    const [, pattern = "", replacement = ""] = line ?? [];
    // Caddy(Go)의 ReplaceAllString 과 JS replace 는 `$1` 을 같게 읽는다.
    const redact = (uri: string) => uri.replace(new RegExp(pattern, "g"), replacement);

    expect(redact("/api/auth/callback/kakao?code=abc&state=xyz")).toBe(
      "/api/auth/callback/kakao?code=REDACTED&state=REDACTED"
    );
    expect(redact("/api/stocks/search?q=삼성&limit=10")).toBe(
      "/api/stocks/search?q=REDACTED&limit=REDACTED"
    );
    expect(redact("/api/health")).toBe("/api/health");
  });

  it("keeps the User-Agent as its own field (headers are deleted)", () => {
    expect(CADDYFILE).toMatch(/^\tlog_append user_agent \{http\.request\.header\.User-Agent\}$/m);
  });

  it("skips health checks and hashed site bundles", () => {
    expect(CADDYFILE).toMatch(
      /^\t@noAccessLog path \/api\/health \/api\/health\/deep \/_site\/assets\/\*$/m
    );
    expect(CADDYFILE).toMatch(/^\tlog_skip @noAccessLog$/m);
  });
});
