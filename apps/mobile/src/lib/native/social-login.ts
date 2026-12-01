import type { SocialProvider } from "@mobile/lib/last-login-method";
import { isBundledApp } from "./bundled-app";

/**
 * 네이티브 앱의 카카오·Apple 로그인 (`packages/native-plugins`).
 *
 * - 카카오: 카카오 SDK (카카오톡 앱 로그인, 없으면 카카오계정 화면) → OIDC ID 토큰.
 * - Apple: Sign in with Apple (iOS `AuthenticationServices`) → identity token.
 * 앱은 ID 토큰과 nonce 를 서버 `signIn.social({ idToken })`·`linkSocial({ idToken })` 로 보내고, 서버가
 * 서명·대상·nonce 를 확인해 세션을 만든다 (`apps/server/src/lib/kakao-id-token.ts`, better-auth Apple).
 *
 * 플러그인이 없거나(브라우저·구버전 앱·Android 의 Apple) 키가 설정되지 않은 빌드면 `null`. 브라우저는
 * 웹 OAuth 로 로그인하지만, 번들 앱은 웹 OAuth 로 가지 않는다 (`allowsWebOAuth`) — 제공자 주소가 앱 밖
 * (Safari)으로 열려 App Store 심사 4 (로그인 중 외부 브라우저)에 걸린다.
 */

export const NATIVE_LOGIN_PLUGINS: Record<SocialProvider, string> = {
  kakao: "SeedbookKakaoLogin",
  apple: "SeedbookAppleSignIn",
};

/** 사용자가 로그인 화면을 닫았을 때 플러그인이 거절하는 코드. */
export const NATIVE_LOGIN_CANCELLED = "CANCELLED";

export interface NativeIdTokenPlugin {
  /** SDK 키·플랫폼이 준비돼 이 기기에서 네이티브 로그인을 할 수 있는지. */
  isAvailable(): Promise<{ available: boolean }>;
  /**
   * 로그인하고 ID 토큰을 받는다. 카카오는 nonce 를 그대로, Apple 은 SHA-256 (hex) 으로 요청에 넣는다
   * — 서버는 둘 다 받는다 (better-auth `nonceComparison: "exact-or-sha256"`).
   */
  signIn(options: { nonce: string }): Promise<NativeSignInResponse>;
}

export interface NativeSignInResponse {
  idToken: string;
  /** Apple 만: 서버가 refresh token 으로 바꿔 두고 탈퇴 때 철회한다 (`lib/native/apple-token.ts`). */
  authorizationCode?: string;
  /** Apple 만: authorization code 를 받은 앱(번들 ID) — 서버가 같은 client_id 로 바꾼다. */
  bundleId?: string;
}

/** Sign in with Apple 의 authorization code 와 그것을 받은 앱. */
export interface AppleAuthorization {
  code: string;
  bundleId: string;
}

export type NativeSignInResult =
  | {
      status: "ok";
      idToken: { token: string; nonce: string };
      /** Apple 이 code 를 준 경우만 (카카오·옛 앱 셸은 null). */
      appleAuthorization: AppleAuthorization | null;
    }
  | { status: "cancelled" }
  | { status: "failed" };

/** 로그인마다 새로 만드는 nonce (URL-safe, 256비트). */
export function createNonce(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function isCancelled(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === NATIVE_LOGIN_CANCELLED;
}

/**
 * 네이티브 로그인을 시도한다. 이 기기에서 쓸 수 없으면 null (웹 OAuth 로 간다).
 * `loadPlugin` 은 플러그인이 없으면 null 을 돌려준다.
 */
export async function nativeIdTokenSignIn(
  loadPlugin: () => Promise<{ plugin: NativeIdTokenPlugin } | null>,
  nonce: string = createNonce()
): Promise<NativeSignInResult | null> {
  const loaded = await loadPlugin().catch(() => null);
  if (!loaded) return null;
  const { plugin } = loaded;
  const available = await plugin.isAvailable().then(
    (result) => result.available,
    () => false
  );
  if (!available) return null;
  try {
    const { idToken, authorizationCode, bundleId } = await plugin.signIn({ nonce });
    if (!idToken) return { status: "failed" };
    const appleAuthorization =
      authorizationCode && bundleId ? { code: authorizationCode, bundleId } : null;
    return { status: "ok", idToken: { token: idToken, nonce }, appleAuthorization };
  } catch (error) {
    return isCancelled(error) ? { status: "cancelled" } : { status: "failed" };
  }
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
}

/**
 * 이 앱에 그 provider 의 네이티브 로그인 플러그인이 있는지 (동기). 앱 셸이 주입한 전역으로 판정한다 —
 * 브라우저는 곧바로 false 라 웹 OAuth 가 지금과 똑같이 시작한다.
 */
export function hasNativeLoginPlugin(provider: SocialProvider): boolean {
  if (typeof window === "undefined") return false;
  const capacitor = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
  return (
    capacitor?.isNativePlatform?.() === true &&
    capacitor.isPluginAvailable?.(NATIVE_LOGIN_PLUGINS[provider]) === true
  );
}

/**
 * 이 기기에서 그 수단으로 로그인(연결)할 수 있는지. 번들 앱은 웹 OAuth 를 쓸 수 없다 — 제공자 화면이
 * 서버 주소로 돌아와 앱 번들을 떠난다. 그래서 네이티브 플러그인이 있는 수단만 보인다 (Android 의 Apple 은
 * 숨는다). 브라우저·옛 앱 셸은 웹 OAuth 로 모두 된다.
 */
export function canSignInWith(provider: SocialProvider): boolean {
  return allowsWebOAuth() || hasNativeLoginPlugin(provider);
}

/**
 * 네이티브 로그인을 쓸 수 없을 때 웹 OAuth 로 가도 되는지. 번들 앱은 안 된다 — 제공자 화면 주소가
 * 앱 origin 밖이라 Capacitor 가 Safari 로 열고(로그인 중 앱을 떠난다, App Store 심사 4), 돌아올 주소도
 * 서버라 앱으로 돌아오지 못한다. 그때는 로그인 실패로 안내한다.
 */
export function allowsWebOAuth(): boolean {
  return !isBundledApp();
}

/** 이 기기의 네이티브 카카오·Apple 로그인. 쓸 수 없으면 null. */
export function signInNatively(provider: SocialProvider): Promise<NativeSignInResult | null> {
  return nativeIdTokenSignIn(async () => {
    if (!hasNativeLoginPlugin(provider)) return null;
    const { registerPlugin } = await import("@capacitor/core");
    // 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸 thenable 로 취급되지 않게 한다.
    return { plugin: registerPlugin<NativeIdTokenPlugin>(NATIVE_LOGIN_PLUGINS[provider]) };
  });
}
