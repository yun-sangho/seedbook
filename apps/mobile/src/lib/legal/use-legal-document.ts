import { useCallback, useEffect, useState } from "react";
import type { LegalDocumentId } from "@seedbook/domain/legal";
import { type LegalDocumentLoad, loadLegalDocument } from "./load-legal-document";

export type LegalDocumentState = { status: "loading" } | LegalDocumentLoad;

/**
 * 문서·버전이 바뀔 때마다 서버에서 원문을 받아 보여 줄 버전을 고른다 (`loadLegalDocument`). `reload` 는 실패한
 * 뒤 다시 받기. 앱 안 문서 화면과 소개 사이트의 약관 페이지가 같이 쓴다.
 */
export function useLegalDocument(
  fetchImpl: typeof fetch,
  document: LegalDocumentId,
  version: string | undefined
): { state: LegalDocumentState; reload: () => void } {
  const [state, setState] = useState<LegalDocumentState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // 다시 받기 버튼을 누른 횟수가 바뀌어도 새로 받는다.
    void attempt;
    let cancelled = false;
    setState({ status: "loading" });
    void loadLegalDocument(fetchImpl, document, version).then((loaded) => {
      if (!cancelled) setState(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchImpl, document, version, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return { state, reload };
}
