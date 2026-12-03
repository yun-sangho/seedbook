import { isBundledApp } from "./native/bundled-app";
import { BUNDLED_APP_API_BASE_URL } from "./native/bundled-app-api";
import { nativeSessionToken, type SessionTokenStore } from "./native/session-token";

/**
 * 클라이언트가 우리 API(`/api/*`)를 부르는 유일한 길. API 서버 주소는
 * - 빌드 값 `SEEDBOOK_API_BASE_URL` (vite.config.ts 가 빌드 때 넣는다) 이 있으면 그것,
 * - 없으면 번들 앱(`lib/native/bundled-app.ts`)은 운영 서버, 그 밖(브라우저·옛 앱 셸·dev live-reload)은
 *   같은 origin (빈 문자열).
 * 같은 `dist/` 를 운영 웹과 앱 번들이 함께 쓰므로 번들 앱 여부는 실행 때 가른다.
 * 계정 데이터 요청은 이걸 감싼 `accountFetch` (`lib/account-storage.ts`) 로 보낸다.
 * 직접 `fetch("/api/...")` 하지 않는다 — `api-client-guard.test.ts` 가 막는다.
 */
export const API_BASE_URL = (
  process.env.SEEDBOOK_API_BASE_URL || (isBundledApp() ? BUNDLED_APP_API_BASE_URL : "")
).replace(/\/+$/, "");

/** `/api/...` 경로에 API 서버 주소를 붙인다. */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

/** 세션을 끝내는 better-auth 경로. 성공하면 앱의 세션 토큰도 지운다. */
const SESSION_ENDING_PATHS = ["/api/auth/sign-out", "/api/auth/delete-user"];

function requestPath(input: Parameters<typeof fetch>[0]): string {
  const url = input instanceof Request ? input.url : String(input);
  try {
    return new URL(url, "http://localhost").pathname;
  } catch {
    return url;
  }
}

/**
 * 네이티브 앱의 bearer 세션 (`lib/native/session-token.ts`).
 * - 토큰이 있으면 `Authorization: Bearer` 를 붙인다 (요청이 이미 Authorization 을 정했으면 그대로).
 * - 응답의 `set-auth-token` (로그인·생체 인증 로그인이 새 세션을 만들 때) 을 저장한다 — 다른 계정으로
 *   로그인하면 그 계정 토큰으로 바뀐다.
 * - 로그아웃·탈퇴가 성공하면 지운다.
 * 토큰이 없으면 (브라우저·구버전 앱) 요청을 그대로 보낸다 — 쿠키 세션.
 */
export function createAuthorizedFetch(
  fetchImpl: typeof fetch,
  tokens: SessionTokenStore
): typeof fetch {
  return async (input, init) => {
    // 브라우저: 지금과 똑같이 곧바로 보낸다 (await 를 끼우지 않는다).
    if (!tokens.enabled()) return fetchImpl(input, init);
    const token = await tokens.read();
    let response: Response;
    if (token) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : {}));
      if (!headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
      response = await fetchImpl(input, { ...init, headers });
    } else {
      response = await fetchImpl(input, init);
    }

    const issued = response.headers.get("set-auth-token");
    if (issued) await tokens.save(issued);
    else if (response.ok && SESSION_ENDING_PATHS.includes(requestPath(input))) await tokens.clear();
    return response;
  };
}

/**
 * 요청에 제한 시간을 둔다. 서버가 연결은 받고 답하지 않으면(프로세스가 멈춤) 브라우저·WebView 는 오래(OS 제한
 * 시간) 기다린다 — 앱 시작 화면이 그 요청을 기다리면 스피너에 갇힌다. 시간이 지나면 `TimeoutError` 로 취소한다.
 * 부르는 쪽이 준 `signal` 도 그대로 따른다. (`AbortSignal.timeout` 대신 타이머를 쓴다 — 테스트의 가짜 시계가
 * 움직인다.)
 */
export function withTimeout(fetchImpl: typeof fetch, timeoutMs: number): typeof fetch {
  return async (input, init) => {
    const controller = new AbortController();
    const outer = init?.signal;
    const forward = () => controller.abort(outer?.reason);
    if (outer?.aborted) forward();
    else outer?.addEventListener("abort", forward, { once: true });
    const timer = setTimeout(
      () => controller.abort(new DOMException("request timed out", "TimeoutError")),
      timeoutMs
    );
    try {
      return await fetchImpl(input, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", forward);
    }
  };
}

/** 세션 확인(`get-session`)을 기다리는 최대 시간. 시간이 지나면 서버에 닿지 못한 것으로 본다 (`offline-session.ts`). */
export const SESSION_CHECK_TIMEOUT_MS = 15_000;

const SESSION_CHECK_PATH = "/api/auth/get-session";

/**
 * 세션 확인에만 제한 시간을 둔다 (`withTimeout`). 기억한 로그인이 없는 시작(`AuthGate`)은 이 응답을 기다리며
 * 로딩 화면을 보이므로, 서버가 답하지 않으면 포기한다. 로그인 같은 다른 인증 요청은 그대로 보낸다.
 */
export function withSessionCheckTimeout(fetchImpl: typeof fetch): typeof fetch {
  const timed = withTimeout(fetchImpl, SESSION_CHECK_TIMEOUT_MS);
  return (input, init) =>
    requestPath(input) === SESSION_CHECK_PATH ? timed(input, init) : fetchImpl(input, init);
}

/** 이미 완성된 주소로 보내는 인증 요청 (better-auth 클라이언트가 쓴다, `lib/auth-client.ts`). */
export const authorizedFetch: typeof fetch = createAuthorizedFetch(
  (input, init) => fetch(input, init),
  nativeSessionToken
);

/**
 * API 요청. 문자열 경로에만 API 서버 주소를 붙이고 (`URL`·`Request` 는 이미 완성된 주소라 그대로),
 * `init` (credentials·헤더 등) 은 그대로 넘긴다 (네이티브 앱은 세션 토큰만 더한다). 모양이 `fetch` 와
 * 같아 fetch 를 주입받는 곳에 그대로 쓴다.
 */
export const apiFetch: typeof fetch = (input, init) =>
  authorizedFetch(typeof input === "string" ? apiUrl(input) : input, init);
