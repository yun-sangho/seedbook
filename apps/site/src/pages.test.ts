import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { APP_SECTIONS, decideAppRoute, decideWebRoute } from "@seedbook/domain/app-routes";
import { describe, expect, it } from "vitest";
import { PRERENDERED_PAGES, SITE_BASE, siteHtmlFile, sitePageFor } from "./pages";

describe("sitePageFor", () => {
  it("serves the introduction at /", () => {
    expect(sitePageFor("/")).toEqual({ kind: "home" });
  });

  it("serves the version in force at /terms and /privacy", () => {
    expect(sitePageFor("/terms")).toEqual({ kind: "legal", document: "terms" });
    expect(sitePageFor("/privacy")).toEqual({ kind: "legal", document: "privacy" });
  });

  it("serves one version at /terms/<version>", () => {
    expect(sitePageFor("/terms/2026-11-25")).toEqual({
      kind: "legal",
      document: "terms",
      version: "2026-11-25",
    });
  });

  it.each(["/home", "/terms/a/b", "/cookies", "/terms/", "/privacy/../x"])(
    "has no page at %s",
    (pathname) => {
      expect(sitePageFor(pathname)).toEqual({ kind: "not-found" });
    }
  );

  it("serves every version of a document from the document's HTML", () => {
    expect(siteHtmlFile(sitePageFor("/terms/2026-11-25"))).toBe("terms.html");
    expect(siteHtmlFile(sitePageFor("/privacy"))).toBe("privacy.html");
  });

  it("prerenders one page per HTML file", () => {
    const files = PRERENDERED_PAGES.map(siteHtmlFile);
    expect(new Set(files).size).toBe(files.length);
  });
});

describe("site pages and the app share one domain", () => {
  const sitePaths = ["/", "/terms", "/terms/2026-11-25", "/privacy", "/privacy/2026-11-25"];
  const appSegments = APP_SECTIONS.map((section) => section.slice(1));

  it.each(sitePaths)("leaves %s to the site in production and in the app dev server", (path) => {
    expect(decideWebRoute(path)).toEqual({ type: "pass" });
    expect(decideAppRoute(path)).toEqual({ type: "pass" });
  });

  it("keeps the site asset folder off the app section names", () => {
    expect(appSegments).not.toContain(SITE_BASE.replaceAll("/", ""));
    expect(decideWebRoute(`${SITE_BASE}assets/x.js`)).toEqual({ type: "pass" });
  });

  it("keeps public files at the site root off the app section names", () => {
    const names = readdirSync(resolve(__dirname, "../public")).map((name) =>
      name.replace(/\..*$/, "")
    );
    expect(names.filter((name) => appSegments.includes(name))).toEqual([]);
  });
});
