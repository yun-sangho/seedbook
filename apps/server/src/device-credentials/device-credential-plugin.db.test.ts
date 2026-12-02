import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { noStoredEmail } from "@server/lib/auth-privacy";
import { nativeAppAuthToken } from "@server/lib/native-auth-token";
import { sessionBearer } from "@server/lib/session-bearer";
import { openTestDb } from "@test/db/test-db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { deviceCredentialPlugin } from "./device-credential-plugin";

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
  plugins: [noStoredEmail(), deviceCredentialPlugin({ db }), sessionBearer(), nativeAppAuthToken()],
});

const createdUserIds: string[] = [];
afterAll(async () => {
  for (const id of createdUserIds) {
    await db.delete(schema.user).where(eq(schema.user.id, id));
  }
  await close();
});

/** 새 사용자로 가입해 로그인된 쿠키를 돌려준다. */
async function signUp(): Promise<{ cookie: string; userId: string }> {
  // 가입만 이메일/비밀번호로 한다 (이메일은 저장되지 않아 다시 로그인할 수는 없다).
  const email = `device-${randomUUID()}@test.local`;
  const response = await post("/sign-up/email", {
    body: { email, password: "password-1234", name: "tester" },
  });
  const body = (await response.json()) as { user: { id: string } };
  createdUserIds.push(body.user.id);
  return { cookie: sessionCookie(response), userId: body.user.id };
}

function sessionCookie(response: Response): string {
  const setCookie = response.headers.getSetCookie().find((c) => c.includes("session_token="));
  if (!setCookie) throw new Error("no session cookie");
  return setCookie.split(";")[0] ?? "";
}

async function post(path: string, init: { body?: unknown; cookie?: string; origin?: string } = {}) {
  return auth.handler(
    new Request(`${BASE_URL}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: init.origin ?? BASE_URL,
        "user-agent": "SeedbookApp/1",
        ...(init.cookie ? { cookie: init.cookie } : {}),
      },
      body: JSON.stringify(init.body ?? {}),
    })
  );
}

async function enroll(cookie: string): Promise<{ credentialId: string; token: string }> {
  const response = await post("/device-credential/enroll", { cookie });
  expect(response.status).toBe(200);
  return (await response.json()) as { credentialId: string; token: string };
}

async function credentialExists(credentialId: string): Promise<boolean> {
  const row = await db.query.deviceCredential.findFirst({
    where: (t, { eq }) => eq(t.id, credentialId),
  });
  return row !== undefined;
}

/** 같은 사용자의 다른 기기 세션 (쓰고 버린 자격 증명으로 로그인해 만든다). */
async function otherDeviceSession(cookie: string): Promise<string> {
  const throwaway = await enroll(cookie);
  const response = await post("/device-credential/sign-in", { body: throwaway });
  await db
    .delete(schema.deviceCredential)
    .where(eq(schema.deviceCredential.id, throwaway.credentialId));
  return sessionCookie(response);
}

async function sessionToken(cookie: string): Promise<string> {
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  if (!session) throw new Error("no session");
  return session.session.token;
}

async function sessionUserId(cookie: string): Promise<string | null> {
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  return session?.user.id ?? null;
}

describe("device credential sign-in (better-auth + real Postgres)", () => {
  it("signs the user in with an enrolled credential and sets a session cookie", async () => {
    const { cookie, userId } = await signUp();
    const credential = await enroll(cookie);

    const response = await post("/device-credential/sign-in", { body: credential });

    expect(response.status).toBe(200);
    expect(await sessionUserId(sessionCookie(response))).toBe(userId);
  });

  it("hands the native app a bearer token for the new session", async () => {
    const { cookie, userId } = await signUp();
    const credential = await enroll(cookie);

    const response = await post("/device-credential/sign-in", {
      body: credential,
      origin: "capacitor://localhost",
    });

    const token = response.headers.get("set-auth-token") ?? "";
    const session = await auth.api.getSession({
      headers: new Headers({ authorization: `Bearer ${token}` }),
    });
    expect(session?.user.id).toBe(userId);
  });

  it("does not hand the session token to a browser (same-origin) request", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);

    const response = await post("/device-credential/sign-in", { body: credential });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-auth-token")).toBeNull();
  });

  it("enrolls with a bearer session instead of a cookie", async () => {
    const { cookie } = await signUp();
    const signIn = await post("/device-credential/sign-in", {
      body: await enroll(cookie),
      origin: "https://localhost",
    });
    const token = signIn.headers.get("set-auth-token") ?? "";

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/device-credential/enroll`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: BASE_URL,
          authorization: `Bearer ${token}`,
        },
        body: "{}",
      })
    );

    expect(response.status).toBe(200);
  });

  it("creates a new session instead of reusing the enrolling one", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);

    const response = await post("/device-credential/sign-in", { body: credential });

    expect(sessionCookie(response)).not.toBe(cookie);
  });

  it("does not store the enrolling device's User-Agent", async () => {
    const { cookie } = await signUp();
    const { credentialId } = await enroll(cookie);

    const [row] = await db
      .select()
      .from(schema.deviceCredential)
      .where(eq(schema.deviceCredential.id, credentialId));

    expect(row?.userAgent).toBeNull();
  });

  it("rejects a wrong token without setting a cookie", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);

    const response = await post("/device-credential/sign-in", {
      body: { credentialId: credential.credentialId, token: "wrong" },
    });

    expect(response.status).toBe(401);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("rejects a malformed body", async () => {
    const response = await post("/device-credential/sign-in", { body: { credentialId: 1 } });

    expect(response.status).toBe(400);
  });

  it("requires a signed-in user to enroll", async () => {
    const response = await post("/device-credential/enroll");

    expect(response.status).toBe(401);
  });

  it("requires a recent sign-in to enroll", async () => {
    const { cookie, userId } = await signUp();
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await db
      .update(schema.session)
      .set({ createdAt: twoDaysAgo })
      .where(eq(schema.session.userId, userId));

    const response = await post("/device-credential/enroll", { cookie });

    expect(response.status).toBe(403);
  });

  it("stops working after the owner revokes it", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);

    const revoke = await post("/device-credential/revoke", {
      cookie,
      body: { credentialId: credential.credentialId },
    });
    const response = await post("/device-credential/sign-in", { body: credential });

    expect(revoke.status).toBe(200);
    expect(response.status).toBe(401);
  });
});

describe("device credentials end with the session (better-auth + real Postgres)", () => {
  it("removes the credential enrolled in the session that signs out", async () => {
    const { cookie } = await signUp();
    const { credentialId } = await enroll(cookie);

    const response = await post("/sign-out", { cookie });

    expect(response.status).toBe(200);
    expect(await credentialExists(credentialId)).toBe(false);
  });

  it("removes the credential when the session it signed in signs out", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);
    const biometricCookie = sessionCookie(
      await post("/device-credential/sign-in", { body: credential })
    );

    await post("/sign-out", { cookie: biometricCookie });

    expect(await credentialExists(credential.credentialId)).toBe(false);
  });

  it("removes the credential when the native app signs out with a bearer token", async () => {
    const { cookie } = await signUp();
    const credential = await enroll(cookie);
    const signIn = await post("/device-credential/sign-in", {
      body: credential,
      origin: "capacitor://localhost",
    });
    const token = signIn.headers.get("set-auth-token") ?? "";

    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-out`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "capacitor://localhost",
          authorization: `Bearer ${token}`,
        },
        body: "{}",
      })
    );

    expect(response.status).toBe(200);
    expect(await credentialExists(credential.credentialId)).toBe(false);
  });

  it("keeps the credential of another device when one device signs out", async () => {
    const { cookie } = await signUp();
    const otherCookie = await otherDeviceSession(cookie);
    const thisDevice = await enroll(cookie);
    const otherDevice = await enroll(otherCookie);

    await post("/sign-out", { cookie });

    expect(await credentialExists(thisDevice.credentialId)).toBe(false);
    expect(await credentialExists(otherDevice.credentialId)).toBe(true);
  });

  it("removes every credential of the user when all sessions are revoked", async () => {
    const { cookie } = await signUp();
    const otherCookie = await otherDeviceSession(cookie);
    const thisDevice = await enroll(cookie);
    const otherDevice = await enroll(otherCookie);

    const response = await post("/revoke-sessions", { cookie });

    expect(response.status).toBe(200);
    expect(await credentialExists(thisDevice.credentialId)).toBe(false);
    expect(await credentialExists(otherDevice.credentialId)).toBe(false);
  });

  it("removes other devices' credentials when other sessions are revoked", async () => {
    const { cookie } = await signUp();
    const otherCookie = await otherDeviceSession(cookie);
    const thisDevice = await enroll(cookie);
    const otherDevice = await enroll(otherCookie);

    await post("/revoke-other-sessions", { cookie });

    expect(await credentialExists(thisDevice.credentialId)).toBe(true);
    expect(await credentialExists(otherDevice.credentialId)).toBe(false);
  });

  it("removes the revoked session's credential", async () => {
    const { cookie } = await signUp();
    const otherCookie = await otherDeviceSession(cookie);
    const otherDevice = await enroll(otherCookie);

    await post("/revoke-session", { cookie, body: { token: await sessionToken(otherCookie) } });

    expect(await credentialExists(otherDevice.credentialId)).toBe(false);
  });

  it("keeps the credential when its session simply expires", async () => {
    const { cookie, userId } = await signUp();
    const credential = await enroll(cookie);
    await db
      .update(schema.session)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(schema.session.userId, userId));

    expect(await sessionUserId(cookie)).toBeNull();
    const response = await post("/device-credential/sign-in", { body: credential });

    expect(response.status).toBe(200);
  });
});
