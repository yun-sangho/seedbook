import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ userId: "user-1" as string | null }));
vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => auth.userId }));

const { GET, POST } = await import("./route");

const URL = "http://localhost/api/account-value-events";
const post = (body: string) =>
  POST(new Request(URL, { method: "POST", headers: { "content-type": "application/json" }, body }));

describe("/api/account-value-events (retired)", () => {
  it("answers an empty list", async () => {
    auth.userId = "user-1";

    const res = await GET(new Request(URL));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ events: [] });
  });

  it("accepts an upload and keeps nothing", async () => {
    auth.userId = "user-1";

    const res = await post('{"events":[{"anything":1}]}');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ saved: 0 });
  });

  it("answers 401 without a signed-in user", async () => {
    auth.userId = null;

    expect((await GET(new Request(URL))).status).toBe(401);
    expect((await post('{"events":[]}')).status).toBe(401);
  });
});
