import { LegalDocumentContent } from "@mobile/components/legal-document-content";
import { useLegalDocument } from "@mobile/lib/legal/use-legal-document";
import { type LegalDocumentId, legalDocumentHref } from "@mobile/lib/legal-documents";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { m } from "@seedbook/domain/copy";
import { SiteHeader } from "./components/site-header";
import { NotFoundPage } from "./not-found-page";

const linkClass = "text-fg-neutral underline underline-offset-4";

/** 같은 origin 의 API (`/api/legal/<문서>/versions`). 사이트는 번들 앱이 아니라 세션도 주소도 손대지 않는다. */
const siteFetch: typeof fetch = (input, init) => fetch(input, init);

/**
 * 약관·개인정보처리방침 공개 페이지 (로그인 불필요). HTML 은 문서마다 하나라 본문이 없고, 브라우저가 서버에서 모든
 * 버전의 원문을 받아 오늘 시행 중인 버전(주소에 버전이 있으면 그 버전 — 지난·시행 예정)을 그린다
 * (`useLegalDocument`, 앱 안 문서 화면과 같다). 앱 스토어·카카오 로그인 심사에 `/privacy` 주소를 쓴다.
 */
export function LegalPage({ document, version }: { document: LegalDocumentId; version?: string }) {
  const { state, reload } = useLegalDocument(siteFetch, document, version);

  if (state.status === "not-found") return <NotFoundPage />;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-x4 py-x10 md:px-x8 md:py-x16">
        {state.status === "loading" && (
          <div className="flex justify-center py-x10">
            <ProgressCircle size="24" aria-label={m.common_legal_loading()} />
          </div>
        )}
        {state.status === "failed" && (
          <div role="alert" className="flex flex-col gap-x2">
            <Callout tone="neutral" description={m.common_legal_load_failed()} />
            <ActionButton variant="neutralWeak" size="medium" onClick={reload}>
              {m.common_retry()}
            </ActionButton>
          </div>
        )}
        {state.status === "loaded" && (
          <LegalDocumentContent
            page={state.page}
            today={state.today}
            renderVersionLink={(linkVersion, children) => (
              <a href={legalDocumentHref(document, linkVersion)} className={linkClass}>
                {children}
              </a>
            )}
          />
        )}
      </main>
    </>
  );
}
