import { useSystemColorScheme } from "./color-scheme";
import { HomePage } from "./home-page";
import { LegalPage } from "./legal-page";
import { NotFoundPage } from "./not-found-page";
import type { SitePage } from "./pages";

/**
 * 사이트 한 페이지. 빌드(서버)와 브라우저(hydrate)가 같은 `page` 로 그린다 — 약관의 버전은 서버 HTML 에
 * 나오지 않고 브라우저가 고른다 (`LegalPage`). 스크롤은 문서(창)가 한다 — 안쪽 스크롤 상자를 두지 않는다
 * (`site-layout.test.ts`: 안 보이는 absolute 제목이 문서 높이를 늘려 맨 아래에서 빈 화면이 됐다).
 */
export function Site({ page }: { page: SitePage }) {
  useSystemColorScheme();
  return (
    <div className="bg-bg-layer-default text-fg-neutral min-h-screen w-full">
      {page.kind === "home" && <HomePage />}
      {page.kind === "legal" && <LegalPage document={page.document} version={page.version} />}
      {page.kind === "not-found" && <NotFoundPage />}
    </div>
  );
}
