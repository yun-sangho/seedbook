import { resolve } from "node:path";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { createWebApp } from "./web";

/** 실제 `public/` (sw.js kill switch·아이콘). */
const publicDir = resolve(__dirname, "../public");

/** `/api` 는 요청을 그대로 받는지만 본다 — API 자체는 `app.test.ts`. */
const api = new Hono().all("/api/*", (c) =>
  c.json({ method: c.req.method, path: c.req.path, query: c.req.query("q") ?? null })
);

const web = createWebApp({ publicDir, api });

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

  // 소개 사이트는 운영 Caddy 가 정적 파일로 준다 (deploy/caddy/seedbook.caddy). 서버까지 온 사이트 주소는 404 —
  // Caddy 가 그 본문을 사이트의 404 페이지로 바꾼다.
  it.each(["/", "/terms", "/privacy/2026-12-02", "/_site/assets/index-abc123.js", "/nope"])(
    "answers %s with 404 (the introduction site is served by Caddy)",
    async (path) => {
      const response = await request(path);

      expect(response.status).toBe(404);
    }
  );

  describe("app paths (the app screens ship only in the native app)", () => {
    it.each([
      "/home",
      "/home/notifications",
      "/home/notifications/delete",
      "/accounts",
      "/accounts/abc",
      "/portfolios/p1/goals/new",
      "/portfolios/p1/weights",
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
      ["a public file", "/sw.js"],
      ["an app path redirect", "/home"],
      ["an unknown page", "/nope"],
      ["the API", "/api/health"],
    ])("adds HSTS, nosniff and a referrer policy to %s", async (_, path) => {
      expect(securityHeaders(await request(path))).toEqual(SECURITY_HEADERS);
    });

    it("adds them to an API response whose headers cannot change (a fetch result)", async () => {
      const redirecting = createWebApp({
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
    const response = await request("/sw.js", { method: "POST" });

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD");
  });
});
