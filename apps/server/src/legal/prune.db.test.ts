import { type Database, schema } from "@seedbook/database";
import { pruneLegalDocuments } from "@seedbook/database/legal/prune";
import { publishLegalDocuments } from "@seedbook/database/legal/publish";
import { LEGAL_DOCUMENT_VERSIONS, type LegalDocumentVersion } from "@seedbook/domain/legal";
import { consentStatus, hasRequiredConsents } from "@server/consents/consents";
import { openTestDb } from "@test/db/test-db";
import { eq, TransactionRollbackError } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

/** legal_document·user_consent 를 다 보는 정리라, 테스트마다 빈 표에서 트랜잭션으로 하고 되돌린다. */
async function inRollback(fn: (tx: Database) => Promise<void>) {
  await db
    .transaction(async (tx) => {
      await tx.delete(schema.legalDocument);
      await tx.delete(schema.userConsent);
      await fn(tx as unknown as Database);
      tx.rollback();
    })
    .catch((error: unknown) => {
      if (!(error instanceof TransactionRollbackError)) throw error;
    });
}

function version(
  document: LegalDocumentVersion["document"],
  effectiveDate: string,
  overrides: Partial<LegalDocumentVersion> = {}
): LegalDocumentVersion {
  return {
    document,
    version: effectiveDate,
    title: document === "terms" ? "이용약관" : "개인정보처리방침",
    effectiveDate,
    requiresConsent: true,
    summary: null,
    body: "## 1. 목적\n\n옛 본문",
    ...overrides,
  };
}

/** 운영에 공개돼 있던 것과 같은 모양 — 첫 버전 2026-11-25 와 재동의가 필요 없는 개정들. */
const OLD = [
  version("terms", "2026-11-25"),
  version("privacy", "2026-11-25"),
  version("terms", "2026-11-30", { requiresConsent: false, summary: "고쳤어요" }),
  // 레포의 새 첫 버전과 이름(2026-12-01)이 같지만 내용이 다른 옛 개정.
  version("privacy", "2026-12-01", { requiresConsent: false, summary: "고쳤어요" }),
];
// 2026-12-01 12:00 KST
const now = new Date("2026-12-01T03:00:00Z");

const consentTo = (tx: Database, userId: string, document: string, versionName: string) =>
  tx.insert(schema.userConsent).values({ userId, document, version: versionName, agreedAt: now });
const published = async (tx: Database) =>
  (await tx.select().from(schema.legalDocument))
    .map((row) => `${row.document}@${row.version}`)
    .sort();

describe("pruning legal versions before launch (real Postgres)", () => {
  it("lists what it would remove without touching anything unless applied", async () => {
    await inRollback(async (tx) => {
      await publishLegalDocuments(tx, OLD, { now: new Date("2026-11-25T03:00:00Z") });
      const userId = await createTestUser();
      await consentTo(tx, userId, "terms", "2026-11-25");
      await consentTo(tx, userId, "privacy", "2026-11-25");

      const result = await pruneLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS);

      expect(result).toEqual({
        versions: [
          "privacy@2026-11-25",
          "privacy@2026-12-01",
          "terms@2026-11-25",
          "terms@2026-11-30",
        ],
        consents: { "terms@2026-11-25": 1, "privacy@2026-11-25": 1 },
        kept: [],
        applied: false,
      });
      expect(await published(tx)).toHaveLength(4);
    });
  });

  it("replaces the old versions with the repo's first versions, and the user agrees again", async () => {
    await inRollback(async (tx) => {
      await publishLegalDocuments(tx, OLD, { now: new Date("2026-11-25T03:00:00Z") });
      const userId = await createTestUser();
      await consentTo(tx, userId, "terms", "2026-11-25");
      // 옛 privacy@2026-12-01 에 동의한 기록 — 이름이 같아도 새 첫 버전에 동의한 것이 아니다.
      await consentTo(tx, userId, "privacy", "2026-12-01");

      await pruneLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS, { apply: true });
      const publish = await publishLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS, { now });

      expect(publish.published.sort()).toEqual(["privacy@2026-12-01", "terms@2026-12-01"]);
      expect(await published(tx)).toEqual(["privacy@2026-12-01", "terms@2026-12-01"]);
      expect(
        await tx.select().from(schema.userConsent).where(eq(schema.userConsent.userId, userId))
      ).toEqual([]);
      const status = await consentStatus(tx, userId, LEGAL_DOCUMENT_VERSIONS, now);
      expect(status.agreed).toBe(false);
      expect(status.agreed === false && status.documents.map((d) => d.change)).toEqual([
        null,
        null,
      ]);
    });
  });

  it("does nothing the second time, and keeps consents to the repo versions", async () => {
    await inRollback(async (tx) => {
      await publishLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS, { now });
      const userId = await createTestUser();
      await consentTo(tx, userId, "terms", "2026-12-01");
      await consentTo(tx, userId, "privacy", "2026-12-01");

      const result = await pruneLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS, { apply: true });

      expect(result).toEqual({
        versions: [],
        consents: {},
        kept: ["privacy@2026-12-01", "terms@2026-12-01"],
        applied: true,
      });
      expect(await hasRequiredConsents(tx, userId, LEGAL_DOCUMENT_VERSIONS, now)).toBe(true);
    });
  });

  it("keeps consents to repo versions that were recorded before they were published", async () => {
    await inRollback(async (tx) => {
      const userId = await createTestUser();
      // 아무것도 공개하지 않았을 때는 레포의 문서로 동의를 받는다 (`loadLegalVersions`).
      await consentTo(tx, userId, "terms", "2026-12-01");
      await consentTo(tx, userId, "privacy", "2026-12-01");

      const result = await pruneLegalDocuments(tx, LEGAL_DOCUMENT_VERSIONS, { apply: true });

      expect(result.consents).toEqual({});
      expect(await hasRequiredConsents(tx, userId, LEGAL_DOCUMENT_VERSIONS, now)).toBe(true);
    });
  });
});

describe("pruning with invalid repo versions", () => {
  it("refuses with an English developer message before reading the DB", async () => {
    await expect(
      pruneLegalDocuments(db, [version("terms", "2026-12-01", { title: "" })])
    ).rejects.toThrow(/^Invalid legal document versions in repo:\nterms@2026-12-01: /);
  });
});
