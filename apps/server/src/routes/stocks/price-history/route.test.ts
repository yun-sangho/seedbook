import { describe, expect, it, vi } from "vitest";

vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => "user-1" }));

const { POST } = await import("./route");

describe("POST /api/stocks/price-history", () => {
  it("answers 400 to a null body", async () => {
    const response = await POST(
      new Request("http://localhost/api/stocks/price-history", { method: "POST", body: "null" })
    );

    expect(response.status).toBe(400);
  });
});
