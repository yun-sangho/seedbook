import type { LegalDocumentVersion } from "@seedbook/domain/legal";
import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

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
    body: "## 1. 목적\n\n본문",
    ...overrides,
  };
}

const published = vi.hoisted(() => ({ versions: [] as LegalDocumentVersion[] }));
vi.mock("@server/legal/legal-versions", () => ({
  getLegalVersions: async () => ({ versions: published.versions, source: "database" }),
}));

const get = (document: string) =>
  GET(new Request(`http://localhost/api/legal/${document}/versions`), {
    params: Promise.resolve({ document }),
  });

describe("GET /api/legal/[document]/versions", () => {
  it("returns every version of the document as raw text, past and upcoming", async () => {
    const first = version("terms", "2026-11-25");
    const upcoming = version("terms", "2099-01-01", { summary: "제5조를 바꿨어요" });
    published.versions = [first, version("privacy", "2026-11-25"), upcoming];

    const response = await get("terms");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ versions: [first, upcoming] });
  });

  it("answers 404 for an unknown document", async () => {
    expect((await get("cookies")).status).toBe(404);
  });
});
