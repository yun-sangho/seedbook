/**
 * 동의 다시 확인 신호. 서버는 현재 약관에 동의하지 않은 사용자의 데이터 API 를 401 로 거절한다 (세션이 없을
 * 때와 같은 응답, 서버 `lib/auth-server.ts` `resolveUserId`). 앱은 동의를 시작할 때 확인하므로, 떠 있는 동안
 * 약관이 개정되거나 동의가 사라지면 동기화만 401 로 멈춘다. 그래서 계정 데이터 요청(`accountFetch`)이 401 을
 * 받으면 이 신호를 보내고, `ConsentGate` 가 동의(와 세션)를 다시 확인한다.
 */
const listeners = new Set<() => void>();

/** 동의 API 자신의 401 은 세션이 없다는 뜻이다 — 다시 확인 신호를 보내지 않는다 (확인이 확인을 부르지 않게). */
const CONSENTS_PATH = "/api/me/consents";

function pathOf(input: Parameters<typeof fetch>[0]): string {
  const url = input instanceof Request ? input.url : String(input);
  try {
    return new URL(url, "http://localhost").pathname;
  } catch {
    return url;
  }
}

/** 계정 데이터 요청의 응답을 보고, 동의·세션을 다시 확인해야 하면 신호를 보낸다. */
export function noticeDataResponse(input: Parameters<typeof fetch>[0], response: Response): void {
  if (response.status !== 401 || pathOf(input) === CONSENTS_PATH) return;
  requestConsentRecheck();
}

export function requestConsentRecheck(): void {
  for (const listener of listeners) listener();
}

export function onConsentRecheck(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
