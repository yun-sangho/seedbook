import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPendingStorageChoice, STORAGE_CHOICE_TIMEOUT_MS } from "./storage-choice";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("fetchPendingStorageChoice", () => {
  it("asks for a choice when the account has not chosen yet", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ chosen: false, inUse: false }));
    expect(await fetchPendingStorageChoice()).toEqual({ current: null });
  });

  // 서버가 연결만 받고 답하지 않으면 앱을 열 때마다 저장 방식 확인 화면에 머물렀다.
  it("opens the app instead of waiting forever when the server never answers", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
        })
    );
    const pending = fetchPendingStorageChoice();
    await vi.advanceTimersByTimeAsync(STORAGE_CHOICE_TIMEOUT_MS);
    expect(await pending).toBeNull();
  });
});
