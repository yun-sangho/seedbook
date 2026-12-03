import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ userId: "user-1" as string | null }));
vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => auth.userId }));

const { GET, POST } = await import("./route");

const post = (body: string) =>
  POST(
    new Request("http://localhost/api/account-value-events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    })
  );

describe("/api/account-value-events", () => {
  it.each([
    ["null", "null"],
    ["a number", "1"],
    ["a list", "[]"],
    ["no events", "{}"],
  ])("answers 400 to a POST body that is %s", async (_, body) => {
    auth.userId = "user-1";
    expect((await post(body)).status).toBe(400);
  });

  it("answers 401 without a signed-in user", async () => {
    auth.userId = null;
    expect((await GET(new Request("http://localhost/api/account-value-events"))).status).toBe(401);
    expect((await post('{"events":[]}')).status).toBe(401);
  });
});
