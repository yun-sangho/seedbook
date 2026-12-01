import type { LegalDocumentVersion } from "@seedbook/domain/legal";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LegalPage } from "./legal-page";

function version(effectiveDate: string, body: string): LegalDocumentVersion {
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

const requested: string[] = [];

beforeEach(() => {
  requested.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  // 2026-12-01 12:00 KST
  vi.setSystemTime(new Date("2026-12-01T03:00:00Z"));
  vi.stubGlobal("fetch", async (url: string) => {
    requested.push(url);
    return Response.json({
      versions: [version("2026-11-25", "첫 본문"), version("2026-11-30", "지금 본문")],
    });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open(props: { version?: string }) {
  await act(async () => {
    render(<LegalPage document="terms" {...props} />);
  });
}

describe("LegalPage", () => {
  it("reads every version from the API and shows the one in force today", async () => {
    await open({});

    expect(requested).toEqual(["/api/legal/terms/versions"]);
    expect(screen.getByText("지금 본문")).toBeInTheDocument();
  });

  it("shows the version in the address", async () => {
    await open({ version: "2026-11-25" });

    expect(screen.getByText("첫 본문")).toBeInTheDocument();
  });

  it("links other versions to their own address", async () => {
    await open({});

    const link = screen.getByRole("link", { name: /2026년 11월 25일/ });
    expect(link).toHaveAttribute("href", "/terms/2026-11-25");
  });

  it("shows the not found page for a version that does not exist", async () => {
    await open({ version: "1999-01-01" });

    expect(screen.getByText("This page could not be found.")).toBeInTheDocument();
  });

  it("offers to try again when the API does not answer", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });

    await open({});

    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
