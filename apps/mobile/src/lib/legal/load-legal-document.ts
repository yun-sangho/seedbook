import { kstDateString } from "@seedbook/domain/kst";
import type { LegalDocumentId, LegalDocumentVersion } from "@seedbook/domain/legal";
import { type DocumentPage, documentPage } from "@seedbook/domain/legal/catalog";

export type LegalDocumentLoad =
  | { status: "loaded"; today: string; page: DocumentPage }
  /** 그런 버전이 없다. */
  | { status: "not-found" }
  /** 서버에 닿지 못했거나 서버가 오류로 답했다. */
  | { status: "failed" };

/**
 * 약관·개인정보처리방침 한 문서를 보여 줄 것. 서버(`/api/legal/<문서>/versions`)는 모든 버전의 원문만 주고,
 * 보여 줄 버전(`version` 이 없으면 지금 시행 중인 버전)은 여기서 오늘 KST 날짜로 고른다. 앱 안 문서 화면과
 * 소개 사이트(apps/site)가 같이 쓴다 — 앱은 `apiFetch`, 사이트는 같은 origin 의 `fetch` 를 넘긴다.
 */
export async function loadLegalDocument(
  fetchImpl: typeof fetch,
  document: LegalDocumentId,
  version: string | undefined,
  now: Date = new Date()
): Promise<LegalDocumentLoad> {
  let versions: LegalDocumentVersion[];
  try {
    const response = await fetchImpl(`/api/legal/${document}/versions`);
    if (!response.ok) return { status: "failed" };
    ({ versions } = (await response.json()) as { versions: LegalDocumentVersion[] });
  } catch {
    return { status: "failed" };
  }

  const today = kstDateString(now);
  const page = documentPage(versions, document, version, today);
  return page ? { status: "loaded", today, page } : { status: "not-found" };
}
