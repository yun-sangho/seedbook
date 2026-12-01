import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Hono } from "hono";
import { afterAll, describe, expect, it } from "vitest";
import { createWebApp } from "./web";

/** 사이트 빌드 결과(`apps/site/dist`)를 흉내 낸 폴더. */
const siteDist = mkdtempSync(join(tmpdir(), "web-site-dist-"));
afterAll(() => rmSync(siteDist, { recursive: true, force: true }));
mkdirSync(join(siteDist, "assets"));
writeFileSync(join(siteDist, "index.html"), "<title>Seedbook</title><p>소개</p>");
writeFileSync(join(siteDist, "terms.html"), "<p>이용약관</p>");
writeFileSync(join(siteDist, "privacy.html"), "<p>개인정보처리방침</p>");
writeFileSync(join(siteDist, "404.html"), "<p>없는 페이지</p>");
writeFileSync(join(siteDist, "assets/index-abc123.js"), "console.log(1)");

/** 실제 `public/` (sw.js kill switch·아이콘). */
const publicDir = resolve(__dirname, "../public");

/** `/api` 는 요청을 그대로 받는지만 본다 — API 자체는 `app.test.ts`. */
const api = new Hono().all("/api/*", (c) =>
  c.json({ method: c.req.method, path: c.req.path, query: c.req.query("q") ?? null })
);

const web = createWebApp({ siteDist, publicDir, api });

const request = (path: string, init?: RequestInit) =>
  web.fetch(new Request(`http://localhost${path}`, init));

describe("web server", () => {
  it.each([
    ["GET", "/api/health"],
    ["POST", "/api/sync/v2/push"],
    ["OPTIONS", "/api/me/preferences"],
  ])("hands %s %s to the API as it came", async (method, path) => {
    const response = await request(`${path}?q=1`, { method });

    expect(await response.json()).toEqual({ method, path, query: "1" });
  });

  it("serves the introduction page at /", async () => {
    const response = await request("/");

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("<title>Seedbook</title>");
    expect(response.headers.get("content-security-policy")).toContain("script-src 'self';");
  });

  it.each([
    ["/terms", "<p>이용약관</p>"],
    ["/terms/2026-11-25", "<p>이용약관</p>"],
    ["/privacy", "<p>개인정보처리방침</p>"],
  ])("serves the legal page %s from the site build", async (path, html) => {
    expect(await (await request(path)).text()).toBe(html);
  });

  it("serves site bundles under /_site", async () => {
    const response = await request("/_site/assets/index-abc123.js");

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });

  it("answers unknown pages with the site's 404 page", async () => {
    const response = await request("/nope");

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<p>없는 페이지</p>");
  });

  describe("app paths (the app screens ship only in the native app)", () => {
    it.each([
      "/home",
      "/home/notifications",
      "/accounts",
      "/accounts/abc",
      "/portfolios/p1/goals/new",
      "/rebalancing/sessions/s1",
      "/settings/storage",
      "/assets/investments",
      "/admin",
      "/m",
      "/m/home",
    ])("sends %s to the introduction page", async (path) => {
      const response = await request(`${path}?signedInWith=kakao`);

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("/");
    });

    it.each([
      ["/m/terms", "/terms"],
      ["/m/privacy/2026-12-02", "/privacy/2026-12-02"],
    ])("sends the old site page %s to %s", async (path, location) => {
      const response = await request(path);

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(location);
    });
  });

  // 서버 앞의 Caddy 와 서버 사이는 http 라 주소를 절대 URL 로 만들면 http 로 내려간다 — 경로만 준다.
  it("drops a trailing slash, keeping the query", async () => {
    const response = await request("/terms/?v=1");

    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe("/terms?v=1");
  });

  describe("public files", () => {
    it("serves the service worker kill switch at /sw.js, checked again on every visit", async () => {
      const response = await request("/sw.js");

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
      expect(response.headers.get("cache-control")).toBe("no-cache");
      expect(await response.text()).toContain("self.registration.unregister()");
    });

    it.each([
      ["/favicon.ico", "image/x-icon"],
      ["/icon.svg", "image/svg+xml"],
      ["/apple-icon.png", "image/png"],
    ])("serves the icon %s", async (path, contentType) => {
      const response = await request(path);

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(contentType);
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    });

    it("answers HEAD without a body", async () => {
      const response = await request("/sw.js", { method: "HEAD" });

      expect(response.status).toBe(200);
      expect(await response.text()).toBe("");
    });
  });

  describe("security headers", () => {
    const SECURITY_HEADERS = {
      "strict-transport-security": "max-age=31536000",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
    };
    const securityHeaders = (response: Response) =>
      Object.fromEntries(Object.keys(SECURITY_HEADERS).map((n) => [n, response.headers.get(n)]));

    it.each([
      ["the introduction page", "/"],
      ["a site bundle", "/_site/assets/index-abc123.js"],
      ["a public file", "/sw.js"],
      ["an app path redirect", "/home"],
      ["an unknown page", "/nope"],
      ["the API", "/api/health"],
    ])("adds HSTS, nosniff and a referrer policy to %s", async (_, path) => {
      expect(securityHeaders(await request(path))).toEqual(SECURITY_HEADERS);
    });

    it("keeps the site's CSP", async () => {
      const response = await request("/");

      expect(response.headers.get("content-security-policy")).toContain("script-src 'self';");
    });

    it("adds them to an API response whose headers cannot change (a fetch result)", async () => {
      const redirecting = createWebApp({
        siteDist,
        publicDir,
        api: { fetch: () => Response.redirect("https://example.com/", 302) },
      });

      const response = await redirecting.fetch(new Request("http://localhost/api/x"));

      expect(response.status).toBe(302);
      expect(securityHeaders(response)).toEqual(SECURITY_HEADERS);
    });

    it("does not touch CORS or framing headers", async () => {
      const response = await request("/api/health");

      expect(response.headers.get("x-frame-options")).toBeNull();
      expect(response.headers.get("cross-origin-resource-policy")).toBeNull();
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    });
  });

  it("refuses other methods outside /api", async () => {
    const response = await request("/", { method: "POST" });

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD");
  });
});
