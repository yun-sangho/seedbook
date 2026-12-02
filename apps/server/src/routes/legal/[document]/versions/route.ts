import { LEGAL_DOCUMENT_IDS, type LegalDocumentId } from "@seedbook/domain/legal";
import { getLegalVersions } from "@server/legal/legal-versions";

/**
 * 약관·개인정보처리방침의 모든 버전 원문 (본문은 작은 마크다운 그대로, 시행일·요약·재동의 여부와 함께, 순서 없음).
 * 시행 중인 버전은 받는 쪽이 오늘 날짜로 고른다 (`@seedbook/domain/legal/catalog` `documentPage`) — 앱 안 문서 화면과
 * 소개 사이트의 `/terms`·`/privacy` 가 읽는다. 로그인이 필요 없다.
 *
 * 옛 앱은 버전 하나를 골라 주는 `/api/legal/[document]` 를 그대로 읽는다 (지우지 않는다).
 */

function isLegalDocumentId(value: string): value is LegalDocumentId {
  return (LEGAL_DOCUMENT_IDS as readonly string[]).includes(value);
}

/** 새로 공개한 버전은 서버 캐시(`getLegalVersions`, 1분)와 이만큼 늦게 보인다. */
const MAX_AGE_SECONDS = 60;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ document: string }> }
) {
  const { document } = await params;
  if (!isLegalDocumentId(document)) return Response.json({ error: "not found" }, { status: 404 });

  const { versions } = await getLegalVersions();
  return Response.json(
    { versions: versions.filter((v) => v.document === document) },
    { headers: { "cache-control": `public, max-age=${MAX_AGE_SECONDS}` } }
  );
}
