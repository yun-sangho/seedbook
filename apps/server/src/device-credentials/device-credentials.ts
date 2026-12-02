import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { type Database, schema } from "@seedbook/database";
import { and, desc, eq, notInArray } from "drizzle-orm";

/**
 * 생체 인증 로그인용 기기 자격 증명. 네이티브 앱이 로그인한 상태에서 토큰을 발급받아 Keychain
 * (iOS) / Keystore (Android) 에 생체 인증으로 잠가 두고, 세션이 없을 때 생체 인증으로 꺼내 다시
 * 로그인한다 (`lib/device-credential-plugin.ts`). 흔히 refresh token 을 생체 인증으로 보호하는
 * 방식과 같다 — better-auth 세션에는 refresh token 이 없어 이 토큰이 그 역할을 한다.
 *
 * 서버에는 토큰의 SHA-256 해시만 둔다. 기기 정보(User-Agent)는 남기지 않는다. 토큰은 256 비트 난수라 솔트·느린 해시가 필요 없다.
 * 쓸 때마다 만료가 미뤄지고, `DEVICE_CREDENTIAL_IDLE_TTL_MS` 동안 쓰지 않으면 지운다. 계속 써도
 * 발급 뒤 `DEVICE_CREDENTIAL_MAX_AGE_MS` 가 지나면 지운다 (카카오/Apple 로 다시 로그인해 새로 발급).
 * 사용자마다 최근에 쓴 `DEVICE_CREDENTIALS_PER_USER` 개만 남긴다.
 *
 * 자격 증명은 마지막으로 쓴 세션(발급한 세션, 그 뒤엔 생체 인증으로 만든 세션)에 묶인다. 그 세션을
 * 로그아웃·끊기하면 지운다 (`device-credential-plugin.ts`). 세션이 그냥 만료될 때는 남긴다 — 그때
 * 다시 로그인하라고 있는 자격 증명이다.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const DEVICE_CREDENTIAL_IDLE_TTL_MS = 90 * DAY_MS;
export const DEVICE_CREDENTIAL_MAX_AGE_MS = 180 * DAY_MS;
export const DEVICE_CREDENTIALS_PER_USER = 5;

const TOKEN_BYTES = 32;
const ID_BYTES = 16;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function tokenMatches(token: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashToken(token), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function createDeviceCredential(
  db: Database,
  input: { userId: string; sessionId: string | null; now: Date }
): Promise<{ credentialId: string; token: string }> {
  const credentialId = randomBytes(ID_BYTES).toString("base64url");
  const token = randomBytes(TOKEN_BYTES).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.insert(schema.deviceCredential).values({
      id: credentialId,
      userId: input.userId,
      sessionId: input.sessionId,
      tokenHash: hashToken(token),
      createdAt: input.now,
      lastUsedAt: input.now,
    });
    const kept = tx
      .select({ id: schema.deviceCredential.id })
      .from(schema.deviceCredential)
      .where(eq(schema.deviceCredential.userId, input.userId))
      .orderBy(desc(schema.deviceCredential.lastUsedAt), desc(schema.deviceCredential.createdAt))
      .limit(DEVICE_CREDENTIALS_PER_USER);
    await tx
      .delete(schema.deviceCredential)
      .where(
        and(
          eq(schema.deviceCredential.userId, input.userId),
          notInArray(schema.deviceCredential.id, kept)
        )
      );
  });
  return { credentialId, token };
}

/** 토큰이 맞으면 주인의 userId. 틀리거나, 없거나, 오래 쓰지 않았거나 너무 오래돼 만료됐으면 null. */
export async function verifyDeviceCredential(
  db: Database,
  input: { credentialId: string; token: string; now: Date }
): Promise<string | null> {
  const row = await db.query.deviceCredential.findFirst({
    where: (t, { eq }) => eq(t.id, input.credentialId),
  });
  if (!row || !tokenMatches(input.token, row.tokenHash)) return null;

  const now = input.now.getTime();
  const idle = now - row.lastUsedAt.getTime() > DEVICE_CREDENTIAL_IDLE_TTL_MS;
  const tooOld = now - row.createdAt.getTime() > DEVICE_CREDENTIAL_MAX_AGE_MS;
  if (idle || tooOld) {
    await db.delete(schema.deviceCredential).where(eq(schema.deviceCredential.id, row.id));
    return null;
  }

  await db
    .update(schema.deviceCredential)
    .set({ lastUsedAt: input.now })
    .where(eq(schema.deviceCredential.id, row.id));
  return row.userId;
}

/** 본인 자격 증명만 지운다. 없거나 다른 사람 것이면 아무 일도 하지 않는다. */
export async function revokeDeviceCredential(
  db: Database,
  input: { userId: string; credentialId: string }
): Promise<void> {
  await db
    .delete(schema.deviceCredential)
    .where(
      and(
        eq(schema.deviceCredential.id, input.credentialId),
        eq(schema.deviceCredential.userId, input.userId)
      )
    );
}

/** 생체 인증 로그인으로 만든 세션에 자격 증명을 옮겨 묶는다 — 이제 그 세션을 로그아웃하면 지운다. */
export async function linkDeviceCredentialSession(
  db: Database,
  input: { credentialId: string; sessionId: string }
): Promise<void> {
  await db
    .update(schema.deviceCredential)
    .set({ sessionId: input.sessionId })
    .where(eq(schema.deviceCredential.id, input.credentialId));
}

/** 그 세션에 묶인 자격 증명을 지운다 (로그아웃·그 세션 끊기). */
export async function revokeDeviceCredentialsOfSession(
  db: Database,
  input: { sessionId: string }
): Promise<void> {
  await db
    .delete(schema.deviceCredential)
    .where(eq(schema.deviceCredential.sessionId, input.sessionId));
}

/** 그 사용자의 자격 증명을 모두 지운다 (모든 세션 끊기). */
export async function revokeDeviceCredentialsOfUser(
  db: Database,
  input: { userId: string }
): Promise<void> {
  await db.delete(schema.deviceCredential).where(eq(schema.deviceCredential.userId, input.userId));
}
