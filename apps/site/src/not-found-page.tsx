import { SiteHeader } from "./components/site-header";

/**
 * 사이트에 없는 주소·없는 약관 버전 (응답은 404). 문구는 Next 기본 404 페이지와 같다 (카탈로그 밖 영어 문구).
 */
export function NotFoundPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-col items-center justify-center gap-x2 px-x4 py-x16 md:flex-row md:gap-x5">
        <h1 className="t10-bold md:border-stroke-neutral-muted md:border-r md:pr-x5">404</h1>
        <p className="t5-regular text-fg-neutral-muted">This page could not be found.</p>
      </main>
    </>
  );
}
