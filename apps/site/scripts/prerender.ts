/**
 * 빌드 마지막 단계: 페이지마다 HTML 을 미리 그린다 (`pnpm --filter @seedbook/site build`). 브라우저 빌드(`dist/`)의
 * `index.html` 을 틀로, 서버 빌드(`dist-server/entry-server.js`)의 `renderPage` 로 `dist/<페이지>.html` 을 쓴다.
 * 서버 빌드는 HTML 을 만드는 데만 쓰고 배포하지 않는다.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = resolve(ROOT, "dist");
const SERVER_ENTRY = resolve(ROOT, "dist-server/entry-server.js");

type EntryServer = typeof import("../src/entry-server");

const { renderPage, PRERENDERED_PAGES, siteHtmlFile } = (await import(
  pathToFileURL(SERVER_ENTRY).href
)) as EntryServer;

// 틀(index.html)은 소개 페이지가 덮어쓰므로 먼저 읽는다.
const template = readFileSync(resolve(DIST, "index.html"), "utf8");
for (const page of PRERENDERED_PAGES) {
  const file = siteHtmlFile(page);
  writeFileSync(resolve(DIST, file), renderPage(template, page));
  console.log(`[prerender] dist/${file}`);
}
rmSync(resolve(ROOT, "dist-server"), { recursive: true, force: true });
