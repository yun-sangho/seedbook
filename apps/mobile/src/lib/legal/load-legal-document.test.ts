import type { LegalDocumentVersion } from "@seedbook/domain/legal";
import { describe, expect, it } from "vitest";
import { loadLegalDocument } from "./load-legal-document";

function version(effectiveDate: string, body = `${effectiveDate} 본문`): LegalDocumentVersion {
  return {
    document: "terms",
    version: effectiveDate,
    title: "이용약관",
    effectiveDate,
    requiresConsent: true,
    summary: null,
    body,
  };
}

const FIRST = version("2026-11-25");
const SECOND = version("2026-12-10");

/** `/api/legal/<문서>/versions` 만 답하는 서버. */
function server(versions: LegalDocumentVersion[], status = 200) {
  const requested: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    requested.push(String(input));
    return Response.json({ versions }, { status });
  }) as typeof fetch;
  return { fetchImpl, requested };
}

// 2026-12-09 23:30 KST — UTC 로는 같은 날 14:30.
const BEFORE_SECOND = new Date("2026-12-09T14:30:00Z");
// 2026-12-10 00:30 KST — UTC 로는 아직 12월 9일.
const SECOND_IN_FORCE = new Date("2026-12-09T15:30:00Z");

describe("loadLegalDocument", () => {
  it("reads every version of the document from the server", async () => {
    const { fetchImpl, requested } = server([FIRST]);

    await loadLegalDocument(fetchImpl, "terms", undefined, BEFORE_SECOND);

    expect(requested).toEqual(["/api/legal/terms/versions"]);
  });

  it("shows the version in force on today's KST date", async () => {
    const before = await loadLegalDocument(
      server([FIRST, SECOND]).fetchImpl,
      "terms",
      undefined,
      BEFORE_SECOND
    );
    const after = await loadLegalDocument(
      server([FIRST, SECOND]).fetchImpl,
      "terms",
      undefined,
      SECOND_IN_FORCE
    );

    expect(before).toMatchObject({
      status: "loaded",
      page: { shown: FIRST, state: "current", next: SECOND },
    });
    expect(after).toMatchObject({ status: "loaded", page: { shown: SECOND, state: "current" } });
  });

  it("passes today's KST date along for the version history marks", async () => {
    const loaded = await loadLegalDocument(
      server([FIRST]).fetchImpl,
      "terms",
      undefined,
      SECOND_IN_FORCE
    );

    expect(loaded).toMatchObject({ today: "2026-12-10" });
  });

  it("shows a requested past or upcoming version", async () => {
    const loaded = await loadLegalDocument(
      server([FIRST, SECOND]).fetchImpl,
      "terms",
      "2026-12-10",
      BEFORE_SECOND
    );

    expect(loaded).toMatchObject({ status: "loaded", page: { shown: SECOND, state: "upcoming" } });
  });

  it("reports a version that does not exist", async () => {
    const loaded = await loadLegalDocument(
      server([FIRST]).fetchImpl,
      "terms",
      "1999-01-01",
      BEFORE_SECOND
    );

    expect(loaded).toEqual({ status: "not-found" });
  });

  it("fails when the server does not answer", async () => {
    const offline = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;

    expect(await loadLegalDocument(offline, "terms", undefined, BEFORE_SECOND)).toEqual({
      status: "failed",
    });
  });

  it("fails when the server answers with an error", async () => {
    const loaded = await loadLegalDocument(
      server([], 500).fetchImpl,
      "terms",
      undefined,
      BEFORE_SECOND
    );

    expect(loaded).toEqual({ status: "failed" });
  });
});
