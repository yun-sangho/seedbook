import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { serveSite } from "./static-site";

/** 사이트 빌드 결과(`apps/site/dist`)를 흉내 낸 폴더. */
const dist = mkdtempSync(join(tmpdir(), "site-dist-"));
afterAll(() => rmSync(dist, { recursive: true, force: true }));
mkdirSync(join(dist, "assets"));
mkdirSync(join(dist, "landing"));
writeFileSync(join(dist, "index.html"), "<p>소개</p>");
writeFileSync(join(dist, "terms.html"), "<p>이용약관</p>");
writeFileSync(join(dist, "privacy.html"), "<p>개인정보처리방침</p>");
writeFileSync(join(dist, "404.html"), "<p>없는 페이지</p>");
writeFileSync(join(dist, "assets/index-abc123.js"), "console.log(1)");
writeFileSync(join(dist, "landing/garden-light.webp"), "webp");
writeFileSync(join(dist, "color-scheme.js"), "void 0");

const get = (path: string, method = "GET") =>
  serveSite(new Request(`http://localhost${path}`, { method }), dist);

describe("serveSite", () => {
  it.each([
    ["/", "<p>소개</p>"],
    ["/terms", "<p>이용약관</p>"],
    ["/terms/2026-11-25", "<p>이용약관</p>"],
    ["/privacy", "<p>개인정보처리방침</p>"],
    ["/privacy/2026-12-02", "<p>개인정보처리방침</p>"],
  ])("serves the prerendered page for %s", async (path, html) => {
    const response = await get(path);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await response.text()).toBe(html);
  });

  it("asks browsers to check pages again, so a deploy's new bundles show at once", async () => {
    expect((await get("/terms")).headers.get("cache-control")).toBe("no-cache");
  });

  it("sends a content security policy without inline scripts on pages", async () => {
    const policy = (await get("/")).headers.get("content-security-policy") ?? "";

    expect(policy).toContain("script-src 'self';");
    expect(policy).not.toContain("nonce");
    expect(policy).toContain("frame-ancestors 'none'");
  });

  it("answers unknown pages with the 404 page", async () => {
    const response = await get("/nope");

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<p>없는 페이지</p>");
  });

  it("serves hashed bundles for a year", async () => {
    const response = await get("/_site/assets/index-abc123.js");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });

  it("serves public files without a long cache (their names do not change)", async () => {
    const response = await get("/_site/landing/garden-light.webp");

    expect(response.headers.get("content-type")).toBe("image/webp");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
  });

  it.each([
    "/_site/missing.js",
    "/_site/../index.html",
    "/_site/%2e%2e/index.html",
    "/_site/",
    "/_site/assets",
  ])("answers 404 for %s", async (path) => {
    expect((await get(path)).status).toBe(404);
  });

  it("answers HEAD without a body", async () => {
    const response = await get("/terms", "HEAD");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
  });
});
