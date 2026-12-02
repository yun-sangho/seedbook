import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTimeout } from "./request-timeout";

/** 답하지 않는 서버 — 요청이 취소될 때만 끝난다. */
const neverAnswers = vi.fn(
  (_input: Parameters<typeof fetch>[0], init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })
);

beforeEach(() => {
  vi.useFakeTimers();
  neverAnswers.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("withTimeout", () => {
  it("gives up on a request the server never answers", async () => {
    const request = withTimeout(neverAnswers, 1_000)("/api/x");
    const failed = expect(request).rejects.toMatchObject({ name: "TimeoutError" });
    await vi.advanceTimersByTimeAsync(1_000);
    await failed;
  });

  it("passes the answer through when it arrives in time", async () => {
    const answer = vi.fn(async () => new Response("ok"));
    const response = await withTimeout(answer, 1_000)("/api/x", { method: "GET" });
    expect(await response.text()).toBe("ok");
    expect(answer).toHaveBeenCalledWith("/api/x", expect.objectContaining({ method: "GET" }));
  });

  it("still honours the caller's own cancel", async () => {
    const controller = new AbortController();
    const request = withTimeout(neverAnswers, 60_000)("/api/x", { signal: controller.signal });
    const failed = expect(request).rejects.toBeDefined();
    controller.abort(new DOMException("cancelled", "AbortError"));
    await failed;
  });
});
