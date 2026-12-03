import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ userId: "user-1" as string | null }));
vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => auth.userId }));

const { GET, POST } = await import("./route");

const post = (body: string) =>
  POST(
    new Request("http://localhost/api/portfolio-snapshots", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    })
  );

describe("/api/portfolio-snapshots", () => {
  it.each([
    ["null", "null"],
    ["a number", "1"],
    ["a list", "[]"],
    ["no snapshots", "{}"],
  ])("answers 400 to a POST body that is %s", async (_, body) => {
    auth.userId = "user-1";
    expect((await post(body)).status).toBe(400);
  });

  it("answers 401 without a signed-in user", async () => {
    auth.userId = null;
    expect((await GET(new Request("http://localhost/api/portfolio-snapshots"))).status).toBe(401);
    expect((await post('{"snapshots":[]}')).status).toBe(401);
  });
});
