import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { noStoredEmail } from "@server/lib/auth-privacy";
import { nativeAppAuthToken } from "@server/lib/native-auth-token";
import { openTestDb } from "@test/db/test-db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { sessionBearer } from "./session-bearer";

const { db, close } = openTestDb();
const BASE_URL = "http://localhost:3001";

const auth = betterAuth({
  baseURL: BASE_URL,
  secret: "test-secret-test-secret-test-secret",
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: { enabled: true },
  plugins: [noStoredEmail(), sessionBearer(), nativeAppAuthToken()],
});

const createdUserIds: string[] = [];
afterAll(async () => {
  for (const id of createdUserIds) {
    await db.delete(schema.user).where(eq(schema.user.id, id));
  }
  await close();
});

/** 앱 origin 으로 가입해 응답의 `set-auth-token` (서명된 토큰) 과 사용자 id 를 돌려준다. */
async function signUpFromApp(): Promise<{ signedToken: string; userId: string }> {
  const response = await auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "capacitor://localhost" },
      body: JSON.stringify({
        email: `bearer-${randomUUID()}@test.local`,
        password: "password-1234",
        name: "tester",
      }),
    })
  );
  const body = (await response.json()) as { user: { id: string } };
  createdUserIds.push(body.user.id);
  return { signedToken: response.headers.get("set-auth-token") ?? "", userId: body.user.id };
}

async function bearerUserId(token: string): Promise<string | null> {
  const session = await auth.api.getSession({
    headers: new Headers({ authorization: `Bearer ${token}` }),
  });
  return session?.user.id ?? null;
}

describe("session bearer (better-auth + real Postgres)", () => {
  it("accepts the signed token the app receives in set-auth-token", async () => {
    const { signedToken, userId } = await signUpFromApp();

    expect(signedToken).toContain(".");
    expect(await bearerUserId(signedToken)).toBe(userId);
  });

  it("rejects a session token without its signature", async () => {
    const { signedToken } = await signUpFromApp();
    const [bareToken] = decodeURIComponent(signedToken).split(".");

    expect(await bearerUserId(bareToken ?? "")).toBeNull();
  });

  it("rejects a token whose signature does not match", async () => {
    const { signedToken } = await signUpFromApp();
    const [bareToken] = decodeURIComponent(signedToken).split(".");

    expect(await bearerUserId(`${bareToken}.forged-signature`)).toBeNull();
  });
});
