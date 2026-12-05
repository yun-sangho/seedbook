import { describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ userId: "user-1" as string | null }));
vi.mock("@server/lib/auth-server", () => ({ resolveUserId: async () => auth.userId }));

const { GET, POST } = await import("./route");

const URL = "http://localhost/api/value-records";
const post = (body: string) =>
  POST(new Request(URL, { method: "POST", headers: { "content-type": "application/json" }, body }));

describe("/api/value-records", () => {
  it.each([
    ["null", "null"],
    ["a number", "1"],
    ["a list", "[]"],
    ["accounts that are not a list", '{"accounts":{}}'],
    ["portfolios that are not a list", '{"portfolios":1}'],
    ["totals that are not a list", '{"totals":{}}'],
  ])("answers 400 to a POST body that is %s", async (_, body) => {
    auth.userId = "user-1";
    expect((await post(body)).status).toBe(400);
  });

  it("answers 400 to more lines than one request takes", async () => {
    auth.userId = "user-1";
    const many = Array.from({ length: 1001 }, () => ({}));

    expect((await post(JSON.stringify({ accounts: many }))).status).toBe(400);
    expect((await post(JSON.stringify({ totals: many }))).status).toBe(400);
  });

  it.each([
    "only=stocks",
    "only=accounts&accountId=abc",
    "only=accounts&limit=1000",
    "only=portfolios&before=yesterday",
    "only=accounts&view=month&month=2026-13",
    "only=totals&view=month",
    "only=totals&view=daily",
  ])("answers 400 to the query %s", async (query) => {
    auth.userId = "user-1";
    expect((await GET(new Request(`${URL}?${query}`))).status).toBe(400);
  });

  it("answers 401 without a signed-in user", async () => {
    auth.userId = null;
    expect((await GET(new Request(URL))).status).toBe(401);
    expect((await GET(new Request(`${URL}?only=totals`))).status).toBe(401);
    expect((await post("{}")).status).toBe(401);
  });
});
