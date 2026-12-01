import { type Database, schema } from "@seedbook/database";
import { kstDateString } from "@seedbook/domain/kst";
import { type AppleConfig, appleClientSecretSource } from "@server/lib/apple-auth";
import { and, eq, isNotNull } from "drizzle-orm";
import { decodeJwt } from "jose";

/**
 * Sign in with Apple 토큰 철회 (App Store 심사 5.1.1(v): Apple 로그인을 쓰는 앱은 회원 탈퇴 때 Apple REST API 로
 * 사용자 토큰을 철회한다).
 *
 * 다른 OAuth 토큰은 저장하지 않는다 (`auth-privacy.ts` `privacyDatabaseHooks`). Apple refresh token 만 철회에
 * 쓰려고 그 Apple 연결(`account` 행)에 둔다:
 * 1. 네이티브 앱이 Sign in with Apple 로 로그인·연결한 뒤 authorization code 를 보낸다
 *    (`POST /api/me/apple-token`). code 는 5분 안에 한 번만 쓸 수 있다.
 * 2. 서버가 code 를 그 앱의 번들 ID(client_id)로 바꿔 refresh token 을 받고, 응답 id token 의 `sub` 이
 *    로그인한 사용자의 Apple 연결과 같을 때만 `account.refreshToken` 에 둔다.
 * 3. 탈퇴(better-auth `deleteUser.beforeDelete`)할 때 철회한다. 실패해도 탈퇴는 막지 않는다.
 *
 * better-auth 가 계정 행을 다시 쓰면(연결 갱신) 훅이 토큰을 비운다 — 다음 Apple 로그인 때 다시 둔다.
 * 웹 OAuth 로 로그인했던 옛 계정·Android 처럼 code 를 보낸 적이 없는 Apple 연결은 철회할 토큰이 없다.
 */

/**
 * Apple 갱신 토큰 보관을 알린 개인정보처리방침 버전의 시행일 (`privacy-2026-12-09`). 그 전에는 방침이 "로그인
 * 서비스가 발급한 토큰을 저장하지 않는다" 이므로 두지 않는다 — 시행 뒤 첫 Apple 로그인부터 둔다.
 */
export const APPLE_TOKEN_STORAGE_FROM = "2026-12-09";

export function canStoreAppleTokens(now: Date): boolean {
  return kstDateString(now) >= APPLE_TOKEN_STORAGE_FROM;
}

export const APPLE_TOKEN_URL = "https://appleid.apple.com/auth/token";
export const APPLE_REVOKE_URL = "https://appleid.apple.com/auth/revoke";

/** Apple 요청이 탈퇴·로그인을 오래 붙잡지 않게 한다. */
const APPLE_REQUEST_TIMEOUT_MS = 5_000;

export interface AppleTokenClient {
  /** code 를 받을 수 있는 client_id (네이티브 앱 번들 ID). */
  readonly clientIds: readonly string[];
  /** code → refresh token. code·client_id 가 맞지 않으면 null. */
  exchangeCode(
    code: string,
    clientId: string
  ): Promise<{ refreshToken: string; sub: string } | null>;
  /** refresh token 철회. Apple 이 받으면 true. */
  revoke(refreshToken: string, clientId: string): Promise<boolean>;
}

export function createAppleTokenClient(
  config: AppleConfig,
  fetchImpl: typeof fetch = fetch
): AppleTokenClient {
  // client secret 의 `sub` 은 client_id 와 같아야 한다 — 번들 ID 마다 따로 만든다.
  const secrets = new Map(
    config.appBundleIdentifiers.map((clientId) => [
      clientId,
      appleClientSecretSource({ ...config, clientId }),
    ])
  );

  const post = (url: string, clientId: string, fields: Record<string, string>) => {
    const secret = secrets.get(clientId);
    if (!secret) return null;
    return fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: secret(), ...fields }),
      signal: AbortSignal.timeout(APPLE_REQUEST_TIMEOUT_MS),
    });
  };

  return {
    clientIds: config.appBundleIdentifiers,

    async exchangeCode(code, clientId) {
      const request = post(APPLE_TOKEN_URL, clientId, { code, grant_type: "authorization_code" });
      if (!request) return null;
      const response = await request;
      if (!response.ok) return null;
      const body = (await response.json()) as { refresh_token?: unknown; id_token?: unknown };
      if (typeof body.refresh_token !== "string" || typeof body.id_token !== "string") return null;
      // TLS 로 Apple 에서 바로 받은 응답이라 id token 은 내용만 읽는다.
      const { sub, aud } = decodeJwt(body.id_token);
      const audiences = Array.isArray(aud) ? aud : [aud];
      if (typeof sub !== "string" || !audiences.includes(clientId)) return null;
      return { refreshToken: body.refresh_token, sub };
    },

    async revoke(refreshToken, clientId) {
      const request = post(APPLE_REVOKE_URL, clientId, {
        token: refreshToken,
        token_type_hint: "refresh_token",
      });
      if (!request) return false;
      const response = await request;
      return response.ok;
    },
  };
}

/**
 * 사용자의 Apple 연결(`sub`)에 refresh token 을 둔다. 그 사용자에게 그 Apple 연결이 없으면 false —
 * 다른 사람의 Apple 계정 토큰을 붙이지 않는다.
 */
export async function storeAppleRefreshToken(
  db: Database,
  input: { userId: string; sub: string; refreshToken: string }
): Promise<boolean> {
  const updated = await db
    .update(schema.account)
    .set({ refreshToken: input.refreshToken, updatedAt: new Date() })
    .where(
      and(
        eq(schema.account.userId, input.userId),
        eq(schema.account.providerId, "apple"),
        eq(schema.account.accountId, input.sub)
      )
    )
    .returning({ id: schema.account.id });
  return updated.length > 0;
}

/**
 * 탈퇴 전에 사용자의 Apple 토큰을 철회한다. 토큰을 받은 앱을 따로 적어 두지 않으므로 받을 수 있는 client_id
 * 를 차례로 시도한다 (보통 출시 앱 하나). 철회에 실패하거나 Apple 에 닿지 못해도 던지지 않는다 — 탈퇴를
 * 막지 않는다. 철회한 연결 수를 돌려준다.
 */
export async function revokeAppleTokensForUser(
  db: Database,
  client: AppleTokenClient,
  userId: string
): Promise<number> {
  const rows = await db
    .select({ refreshToken: schema.account.refreshToken })
    .from(schema.account)
    .where(
      and(
        eq(schema.account.userId, userId),
        eq(schema.account.providerId, "apple"),
        isNotNull(schema.account.refreshToken)
      )
    );
  let revoked = 0;
  for (const { refreshToken } of rows) {
    if (!refreshToken) continue;
    for (const clientId of client.clientIds) {
      const ok = await client.revoke(refreshToken, clientId).catch(() => false);
      if (ok) {
        revoked += 1;
        break;
      }
    }
  }
  if (revoked < rows.length) {
    console.warn(`[apple] revoked ${revoked}/${rows.length} Apple tokens before deleting a user`);
  }
  return revoked;
}
