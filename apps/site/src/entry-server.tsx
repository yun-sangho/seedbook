import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { pageHead } from "./head";
import { type SitePage, sitePageFor } from "./pages";
import { Site } from "./site";

export { PRERENDERED_PAGES, siteHtmlFile } from "./pages";
export { sitePageFor };

/**
 * 페이지 하나의 HTML. `template` 은 Vite 가 처리한 `index.html` (빌드는 `dist/index.html`, 개발은
 * `transformIndexHtml`) — 제목·공유 미리보기와 서버에서 그린 화면을 자리에 넣는다. 약관 페이지는 버전 없이 그린다
 * (본문은 브라우저가 받는다). 스타일은 브라우저 빌드가 틀에 넣은 CSS 그대로다 (서버 빌드는 CSS 를 다루지 않는다).
 */
export function renderPage(template: string, page: SitePage): string {
  const shell: SitePage = page.kind === "legal" ? { kind: "legal", document: page.document } : page;
  const app = renderToString(
    <StrictMode>
      <Site page={shell} />
    </StrictMode>
  );
  return template.replace("<!--site-head-->", pageHead(shell)).replace("<!--site-app-->", app);
}
