import type { BundleReport } from "@server/app-bundles/app-bundles";
import { reportReporter } from "@server/app-bundles/report-source";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 경계만 모킹한다: 세션, DB 저장.
const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@server/lib/auth-server", () => ({
  resolveSessionUserId: async () => session.userId,
}));
const recorded = vi.hoisted(() => [] as BundleReport[]);
vi.mock("@server/app-bundles/app-bundles", () => ({
  recordBundleReport: async (_db: unknown, report: BundleReport) => {
    recorded.push(report);
    return "recorded";
  },
}));
vi.mock("@seedbook/database", () => ({ db: {} }));

const { POST } = await import("./route");

const post = () =>
  POST(
    new Request("http://localhost/api/app-bundle/reports", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.7" },
      body: JSON.stringify({
        bundleId: "abc123-1",
        installId: "device-0001",
        outcome: "rolled_back",
      }),
    })
  );

describe("POST /api/app-bundle/reports", () => {
  beforeEach(() => {
    session.userId = null;
    recorded.length = 0;
  });

  it("records a report without a session with no reporter (not counted for auto-halt)", async () => {
    const response = await post();

    expect(response.status).toBe(200);
    expect(recorded[0]?.reporter).toBeNull();
  });

  it("records the signed-in user as a hashed reporter", async () => {
    session.userId = "user-1";

    await post();

    expect(recorded[0]?.reporter).toBe(
      reportReporter("user-1", process.env.BETTER_AUTH_SECRET ?? "")
    );
  });
});
