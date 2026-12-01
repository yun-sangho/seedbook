import { describe, expect, it } from "vitest";
import { renderPage } from "./entry-server";

const TEMPLATE = '<head><!--site-head--></head><body><div id="root"><!--site-app--></div></body>';

describe("renderPage", () => {
  it("puts the page title and share preview into the head", () => {
    const html = renderPage(TEMPLATE, { kind: "legal", document: "privacy" });

    expect(html).toContain("<title>개인정보처리방침 - 씨드북</title>");
    expect(html).toContain(
      '<meta property="og:image" content="https://seedbook.boogie.ing/_site/opengraph-image.png" />'
    );
  });

  it("renders the introduction into the page", () => {
    const html = renderPage(TEMPLATE, { kind: "home" });

    expect(html).not.toContain("<!--site-app-->");
    expect(html).toContain('href="/terms"');
    expect(html).toContain('<meta property="og:type" content="website" />');
  });

  it("renders the same shell for every version of a document (the browser picks the version)", () => {
    expect(renderPage(TEMPLATE, { kind: "legal", document: "terms", version: "2026-11-25" })).toBe(
      renderPage(TEMPLATE, { kind: "legal", document: "terms" })
    );
  });
});
