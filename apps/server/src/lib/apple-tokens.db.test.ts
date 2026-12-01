import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  type AppleTokenClient,
  revokeAppleTokensForUser,
  storeAppleRefreshToken,
} from "./apple-tokens";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

async function linkAccount(userId: string, providerId: string, accountId: string) {
  const id = randomUUID();
  const now = new Date();
  await db.insert(schema.account).values({
    id,
    userId,
    providerId,
    accountId,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

const refreshTokenOf = async (id: string) =>
  (
    await db
      .select({ refreshToken: schema.account.refreshToken })
      .from(schema.account)
      .where(eq(schema.account.id, id))
  )[0]?.refreshToken;

function fakeClient(revoke: AppleTokenClient["revoke"]): AppleTokenClient {
  return {
    clientIds: ["ing.boogie.seedbook", "ing.boogie.seedbook.dev"],
    exchangeCode: vi.fn(),
    revoke: vi.fn(revoke),
  };
}

describe("storeAppleRefreshToken (real Postgres)", () => {
  it("keeps the token on the user's own Apple link", async () => {
    const userId = await createTestUser();
    const sub = `apple-${randomUUID()}`;
    const apple = await linkAccount(userId, "apple", sub);

    expect(await storeAppleRefreshToken(db, { userId, sub, refreshToken: "r1" })).toBe(true);
    expect(await refreshTokenOf(apple)).toBe("r1");
  });

  it("does not attach a token to someone else's Apple link", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const sub = `apple-${randomUUID()}`;
    const apple = await linkAccount(owner, "apple", sub);

    expect(await storeAppleRefreshToken(db, { userId: other, sub, refreshToken: "r1" })).toBe(
      false
    );
    expect(await refreshTokenOf(apple)).toBeNull();
  });
});

describe("revokeAppleTokensForUser (real Postgres)", () => {
  it("revokes each stored Apple token, trying the app client ids in turn", async () => {
    const userId = await createTestUser();
    const sub = `apple-${randomUUID()}`;
    await linkAccount(userId, "apple", sub);
    await linkAccount(userId, "kakao", `${Date.now()}`);
    await storeAppleRefreshToken(db, { userId, sub, refreshToken: "r-dev" });
    // 이 토큰은 Dev 앱이 받았다 — 출시 앱 client_id 로는 거절된다.
    const client = fakeClient(async (_token, clientId) => clientId === "ing.boogie.seedbook.dev");

    expect(await revokeAppleTokensForUser(db, client, userId)).toBe(1);
    expect(client.revoke).toHaveBeenCalledWith("r-dev", "ing.boogie.seedbook");
    expect(client.revoke).toHaveBeenLastCalledWith("r-dev", "ing.boogie.seedbook.dev");
  });

  it("has nothing to revoke for an Apple link that never sent a code", async () => {
    const userId = await createTestUser();
    await linkAccount(userId, "apple", `apple-${randomUUID()}`);
    const client = fakeClient(async () => true);

    expect(await revokeAppleTokensForUser(db, client, userId)).toBe(0);
    expect(client.revoke).not.toHaveBeenCalled();
  });

  it("does not throw when Apple cannot be reached — deleting the account goes on", async () => {
    const userId = await createTestUser();
    const sub = `apple-${randomUUID()}`;
    await linkAccount(userId, "apple", sub);
    await storeAppleRefreshToken(db, { userId, sub, refreshToken: "r1" });
    const client = fakeClient(async () => {
      throw new TypeError("fetch failed");
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(await revokeAppleTokensForUser(db, client, userId)).toBe(0);
  });
});
