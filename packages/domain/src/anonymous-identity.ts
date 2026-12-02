/**
 * 신상 정보 없는 계정 식별.
 *
 * 소셜 로그인(카카오·Apple)에서 이름·이메일·사진을 받지 않고 provider 의 식별 번호만 쓴다.
 * DB 에 신상과 자산 금액이 함께 있으면 특정 개인의 금액을 쉽게 알 수 있기 때문이다.
 * user 표에는 이메일 칸이 없고(`apps/server/src/lib/auth-privacy.ts` 의 `noStoredEmail`), 이름 자리는 기본
 * 이름으로 채운다.
 */

/** 가입할 때 넣는 기본 이름. 사용자가 프로필에서 바꿀 수 있고, 재로그인이 덮어쓰지 않는다. */
// copy-ignore: DB user.name 에 저장하는 기본 값 — 화면은 저장 값을 그대로 보인다
export const ANONYMOUS_USER_NAME = "사용자";
