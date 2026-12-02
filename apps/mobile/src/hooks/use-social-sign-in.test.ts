// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSocialSignIn } from "./use-social-sign-in";

// 경계만 모킹한다: better-auth 클라이언트, 네이티브 플러그인 갈래, Apple code 저장 요청.
const mockSignInSocial = vi.fn();
vi.mock("@mobile/lib/auth-client", () => ({
  authClient: { signIn: { social: (opts: unknown) => mockSignInSocial(opts) } },
}));

const native = vi.hoisted(() => ({
  bundled: false,
  plugin: false,
  result: null as unknown,
}));
vi.mock("@mobile/lib/native/social-login", () => ({
  allowsWebOAuth: () => !native.bundled,
  hasNativeLoginPlugin: () => native.plugin,
  signInNatively: async () => native.result,
}));

const mockSaveAppleAuthorization = vi.fn();
vi.mock("@mobile/lib/native/apple-token", () => ({
  saveAppleAuthorization: (result: unknown) => mockSaveAppleAuthorization(result),
}));

describe("useSocialSignIn", () => {
  beforeEach(() => {
    mockSignInSocial.mockReset().mockResolvedValue({ data: {}, error: null });
    mockSaveAppleAuthorization.mockReset().mockResolvedValue(true);
    native.bundled = false;
    native.plugin = false;
    native.result = null;
  });

  it("never falls back to web OAuth in the bundled app (it would open Safari)", async () => {
    native.bundled = true;
    native.plugin = true;
    native.result = null; // 플러그인은 있지만 이 빌드에서 쓸 수 없다 (키 없음)
    const { result } = renderHook(() => useSocialSignIn("/home"));

    await act(() => result.current.signIn("kakao"));

    expect(mockSignInSocial).not.toHaveBeenCalled();
    expect(result.current.failed).toBe(true);
    expect(result.current.pendingProvider).toBeNull();
  });

  it("still uses web OAuth in the browser", async () => {
    const { result } = renderHook(() => useSocialSignIn("/home"));

    await act(() => result.current.signIn("kakao"));

    expect(mockSignInSocial).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "kakao", callbackURL: "/home?signedInWith=kakao" })
    );
  });

  it("hands the Apple authorization code to the server after a native Apple sign-in", async () => {
    native.bundled = true;
    native.plugin = true;
    native.result = {
      status: "ok",
      idToken: { token: "id.token.sig", nonce: "n" },
      appleAuthorization: { code: "c0de", bundleId: "ing.boogie.seedbook" },
    };
    const replace = vi.fn();
    vi.spyOn(window, "location", "get").mockReturnValue({
      ...window.location,
      replace,
    } as Location);
    const { result } = renderHook(() => useSocialSignIn("/home"));

    await act(() => result.current.signIn("apple"));

    expect(mockSignInSocial).toHaveBeenCalledWith({
      provider: "apple",
      idToken: { token: "id.token.sig", nonce: "n" },
    });
    expect(mockSaveAppleAuthorization).toHaveBeenCalledWith(native.result);
    expect(replace).toHaveBeenCalledWith("/home?signedInWith=apple");
  });
});
