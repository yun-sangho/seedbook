import { bearer } from "better-auth/plugins";

/**
 * 네이티브 앱(앱 번들)의 `Authorization: Bearer <세션 토큰>` 을 세션 쿠키로 바꾸는 better-auth `bearer()`.
 * 세션을 만드는 응답(로그인·생체 인증 로그인)에 `set-auth-token` 헤더로 서명된 토큰(`<토큰>.<서명>`)을 준다.
 *
 * 서명된 토큰만 받는다 (`requireSignature`). 앱은 처음부터 `set-auth-token` (서명된 값)만 저장해 보내고
 * (`apps/mobile/src/lib/api-client.ts`), dev 빠른 로그인도 서명해서 준다.
 */
export function sessionBearer() {
  return bearer({ requireSignature: true });
}
