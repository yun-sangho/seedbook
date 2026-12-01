import { apiFetch } from "@mobile/lib/api-client";
import type { NativeSignInResult } from "./social-login";

/**
 * Sign in with Apple 로 로그인·연결한 뒤 authorization code 를 서버에 넘긴다. 서버가 code 를 refresh token
 * 으로 바꿔 그 Apple 연결에 두고, 회원 탈퇴 때 Apple 에 철회(revoke)를 보낸다 — App Store 심사 5.1.1(v)
 * (`apps/server/src/routes/me/apple-token/route.ts`).
 *
 * 로그인은 이미 끝났으므로 실패해도 로그인을 막지 않는다 (code 는 5분 안에 한 번만 쓸 수 있어 다시 보내지
 * 않는다 — 다음 Apple 로그인 때 새 code 로 다시 둔다). 서버가 이 경로를 모르는 동안(옛 서버)도 같다.
 */
export async function saveAppleAuthorization(
  native: NativeSignInResult,
  fetchImpl: typeof fetch = apiFetch
): Promise<boolean> {
  if (native.status !== "ok" || !native.appleAuthorization) return false;
  try {
    const response = await fetchImpl("/api/me/apple-token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        authorizationCode: native.appleAuthorization.code,
        bundleId: native.appleAuthorization.bundleId,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
