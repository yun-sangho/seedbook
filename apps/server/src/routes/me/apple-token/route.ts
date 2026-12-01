import { db } from "@seedbook/database";
import { canStoreAppleTokens, storeAppleRefreshToken } from "@server/lib/apple-tokens";
import { appleTokenClient } from "@server/lib/auth";
import { resolveSessionUserId } from "@server/lib/auth-server";

/**
 * 네이티브 앱이 Sign in with Apple 로 로그인·연결한 뒤 authorization code 를 보낸다. 서버가 refresh token 으로
 * 바꿔 그 Apple 연결에 두고, 탈퇴 때 철회한다 (`lib/apple-tokens.ts`).
 *
 * 가입 직후(약관 동의 전)에도 부르므로 동의는 보지 않고 세션만 본다.
 * 개인정보처리방침이 토큰 보관을 알리기 전(`canStoreAppleTokens`)에는 code 를 바꾸지 않고 204 로 답한다.
 * 응답: 204 둠(또는 아직 두지 않음) · 400 잘못된 요청·code · 401 세션 없음 · 404 Apple 로그인 꺼짐 · 409 이 사용자의 Apple 연결이 아님.
 */

const MAX_CODE_LENGTH = 1024;

function error(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request): Promise<Response> {
  if (!appleTokenClient) return error(404, "apple sign-in is not enabled");
  const userId = await resolveSessionUserId(request);
  if (!userId) return error(401, "unauthorized");

  let body: { authorizationCode?: unknown; bundleId?: unknown };
  try {
    body = await request.json();
  } catch {
    return error(400, "invalid json");
  }
  const { authorizationCode, bundleId } = body ?? {};
  if (
    typeof authorizationCode !== "string" ||
    authorizationCode.length === 0 ||
    authorizationCode.length > MAX_CODE_LENGTH
  ) {
    return error(400, "invalid authorizationCode");
  }
  if (typeof bundleId !== "string" || !appleTokenClient.clientIds.includes(bundleId)) {
    return error(400, "invalid bundleId");
  }

  if (!canStoreAppleTokens(new Date())) return new Response(null, { status: 204 });

  const exchanged = await appleTokenClient
    .exchangeCode(authorizationCode, bundleId)
    .catch(() => null);
  if (!exchanged) return error(400, "invalid code");

  const stored = await storeAppleRefreshToken(db, { userId, ...exchanged });
  if (!stored) {
    // 다른 Apple 계정의 code — 받은 토큰은 쓰지 않으니 바로 철회한다.
    await appleTokenClient.revoke(exchanged.refreshToken, bundleId).catch(() => false);
    return error(409, "not this user's apple account");
  }
  return new Response(null, { status: 204 });
}
