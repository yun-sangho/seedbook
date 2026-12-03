import { LEGAL_DOCUMENT_IDS, type LegalDocumentVersion } from "@seedbook/domain/legal/types";
import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "../client";
import { legalDocument, userConsent } from "../schema";
import { sameContent } from "./publish";
import { findVersionProblems } from "./validate";

/**
 * 출시 전에 한 번 쓰는 정리 (2026-12-01 결정: 가입자가 없어 지금까지의 약관 개정을 모두 지우고 문서마다 첫 버전
 * 하나로 합쳤다). 레포에 없는 버전이나 레포와 내용이 다른 버전을 `legal_document` 에서 지우고, 그 버전을 가리키는
 * 동의 기록(`user_consent`)도 지운다 — 그 사용자는 다음에 앱을 열 때 지금 버전에 다시 동의한다. 그 뒤
 * `legal:publish` 가 레포의 버전을 첫 버전으로 공개한다. 멱등 — 이미 정리했으면 지울 것이 없다.
 *
 * 공개한 버전은 고치지 않는다는 규칙(`publish.ts`)과 동의 기록을 지우는 일이라 **가입자가 생긴 뒤에는 쓰지 않는다**.
 * `apply` 가 없으면 아무것도 지우지 않고 지울 것만 돌려준다 (운영 DB 를 읽기만 하는 확인).
 */

export interface PruneOptions {
  /** true 면 지운다. 없으면 지울 것만 센다. */
  apply?: boolean;
}

export interface PruneResult {
  /** 지운(지울) 공개 버전 ("문서@버전"). */
  versions: string[];
  /** 지운(지울) 동의 기록 수, "문서@버전" 별. */
  consents: Record<string, number>;
  /** 남는 공개 버전 — 레포와 같은 것. */
  kept: string[];
  applied: boolean;
}

const keyOf = (v: { document: string; version: string }) => `${v.document}@${v.version}`;

export async function pruneLegalDocuments(
  db: Database,
  versions: readonly LegalDocumentVersion[],
  { apply = false }: PruneOptions = {}
): Promise<PruneResult> {
  const invalid = findVersionProblems(versions);
  if (invalid.length > 0)
    throw new Error(`Invalid legal document versions in repo:\n${invalid.join("\n")}`);
  const documents = [...LEGAL_DOCUMENT_IDS];

  return db.transaction(async (tx) => {
    const published = await tx
      .select()
      .from(legalDocument)
      .where(inArray(legalDocument.document, documents));
    const stale = published.filter((row) => {
      const repo = versions.find((v) => v.document === row.document && v.version === row.version);
      return !repo || !sameContent(row, repo);
    });
    const staleKeys = new Set(stale.map(keyOf));
    // 동의 기록이 가리켜도 되는 버전: 레포의 버전 중 다른 내용으로 공개돼 있지 않은 것.
    const validKeys = new Set(versions.map(keyOf).filter((key) => !staleKeys.has(key)));

    const consentRows = await tx
      .select({ document: userConsent.document, version: userConsent.version })
      .from(userConsent)
      .where(inArray(userConsent.document, documents));
    const consents: Record<string, number> = {};
    for (const row of consentRows) {
      const key = keyOf(row);
      if (!validKeys.has(key)) consents[key] = (consents[key] ?? 0) + 1;
    }

    if (apply) {
      for (const key of Object.keys(consents)) {
        const [document, version] = splitKey(key);
        await tx
          .delete(userConsent)
          .where(and(eq(userConsent.document, document), eq(userConsent.version, version)));
      }
      for (const row of stale) {
        await tx
          .delete(legalDocument)
          .where(
            and(eq(legalDocument.document, row.document), eq(legalDocument.version, row.version))
          );
      }
    }

    return {
      versions: stale.map(keyOf).sort(),
      consents,
      kept: published
        .map(keyOf)
        .filter((key) => !staleKeys.has(key))
        .sort(),
      applied: apply,
    };
  });
}

function splitKey(key: string): [string, string] {
  const at = key.indexOf("@");
  return [key.slice(0, at), key.slice(at + 1)];
}
