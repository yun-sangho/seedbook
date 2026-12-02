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
