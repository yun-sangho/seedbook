import { describe, expect, it, vi } from "vitest";

vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => "user-1" }));

const { POST } = await import("./route");

const post = (body: string) =>
  POST(
    new Request("http://localhost/api/account-snapshots", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    })
  );

describe("POST /api/account-snapshots", () => {
  it.each([
    ["null", "null"],
    ["a number", "1"],
    ["a list", "[]"],
    ["no snapshots", "{}"],
  ])("answers 400 to a body that is %s", async (_, body) => {
    expect((await post(body)).status).toBe(400);
  });
});
