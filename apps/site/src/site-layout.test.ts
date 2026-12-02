import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderPage } from "./entry-server";

/**
 * 사이트는 문서(창)가 스크롤한다. 예전에는 body 를 화면 높이로 고정하고 안쪽 div 가 스크롤했는데, 화면에 안 보이는
 * 제목(`sr-only`, absolute)이 기준 삼을 조상이 없어 문서 높이를 늘렸다 — 안쪽 스크롤이 끝나면 창이 더 내려가
 * 빈 화면이 됐다 (2026-12, 소개 페이지 맨 아래에서 끌어내리면 깨짐).
 */
const template = readFileSync(resolve(__dirname, "../index.html"), "utf8");
const FIXED_HEIGHT = /\b(h-screen|h-full|h-dvh|overflow-y-auto|overflow-auto|overflow-y-scroll)\b/;

describe("site layout", () => {
  it("does not pin the body to the screen height", () => {
    const body = /<body class="([^"]*)"/.exec(template)?.[1] ?? "";
    const root = /<div id="root" class="([^"]*)"/.exec(template)?.[1] ?? "";

    expect(body).not.toMatch(FIXED_HEIGHT);
    expect(root).not.toMatch(FIXED_HEIGHT);
  });

  it.each([{ kind: "home" }, { kind: "legal", document: "terms" }, { kind: "not-found" }] as const)(
    "lets the document scroll the $kind page (no inner scroll box)",
    (page) => {
      const html = renderPage(template, page);

      expect(html).not.toMatch(/class="[^"]*\boverflow-y-auto\b/);
    }
  );
});
