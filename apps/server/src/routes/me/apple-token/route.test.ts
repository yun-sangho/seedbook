import { beforeEach, describe, expect, it, vi } from "vitest";

// 경계만 모킹한다: 세션, Apple 토큰 클라이언트, DB 저장.
const session = vi.hoisted(() => ({ userId: "user-1" as string | null }));
vi.mock("@server/lib/auth-server", () => ({
  resolveSessionUserId: async () => session.userId,
}));

const client = vi.hoisted(() => ({
  clientIds: ["ing.boogie.seedbook"],
  exchangeCode: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock("@server/lib/auth", () => ({ appleTokenClient: client }));

const store = vi.hoisted(() => ({ stored: true, allowed: true }));
vi.mock("@server/lib/apple-tokens", () => ({
  canStoreAppleTokens: () => store.allowed,
  storeAppleRefreshToken: vi.fn(async () => store.stored),
}));
vi.mock("@seedbook/database", () => ({ db: {} }));

const { POST } = await import("./route");

const post = (body: unknown) =>
  POST(
    new Request("http://localhost/api/me/apple-token", {
      method: "POST",
      body: JSON.stringify(body),
    })
  );

const valid = { authorizationCode: "c0de", bundleId: "ing.boogie.seedbook" };

describe("POST /api/me/apple-token", () => {
  beforeEach(() => {
    session.userId = "user-1";
    store.stored = true;
    store.allowed = true;
    client.exchangeCode.mockReset().mockResolvedValue({ refreshToken: "r", sub: "s" });
    client.revoke.mockReset().mockResolvedValue(true);
  });

  it("keeps the refresh token for the signed-in user", async () => {
    expect((await post(valid)).status).toBe(204);
    expect(client.exchangeCode).toHaveBeenCalledWith("c0de", "ing.boogie.seedbook");
  });

  it("needs a session", async () => {
    session.userId = null;

    expect((await post(valid)).status).toBe(401);
  });

  it("refuses an app that is not ours", async () => {
    expect((await post({ ...valid, bundleId: "com.example.other" })).status).toBe(400);
    expect(client.exchangeCode).not.toHaveBeenCalled();
  });

  it("refuses a code Apple does not accept", async () => {
    client.exchangeCode.mockResolvedValue(null);

    expect((await post(valid)).status).toBe(400);
  });

  it("revokes right away a token for an Apple account this user is not linked to", async () => {
    store.stored = false;

    expect((await post(valid)).status).toBe(409);
    expect(client.revoke).toHaveBeenCalledWith("r", "ing.boogie.seedbook");
  });

  it("does not exchange the code before the privacy policy discloses the token", async () => {
    store.allowed = false;

    expect((await post(valid)).status).toBe(204);
    expect(client.exchangeCode).not.toHaveBeenCalled();
  });
});
