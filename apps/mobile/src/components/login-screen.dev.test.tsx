import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 개발용 빠른 로그인은 dev 빌드에서만 그린다 — `login-screen.tsx` 가 NODE_ENV 를 모듈 로드 때 읽으므로 env 를
// 바꾼 뒤 새로 import 한다. 서버(경계)만 모킹한다.
const posts: unknown[] = [];
vi.mock("@mobile/lib/api-client", () => ({
  apiFetch: async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST") {
      posts.push(JSON.parse(String(init.body)));
      return new Response(null, { status: 204 });
    }
    return Response.json({
      scenarios: [
        { name: "dev", label: "기존 dev 사용자", description: "" },
        { name: "new-user", label: "막 가입 (약관 동의 전)", description: "" },
      ],
    });
  },
}));
vi.mock("@mobile/lib/auth-client", () => ({ authClient: { signIn: { social: vi.fn() } } }));

async function openLogin() {
  vi.resetModules();
  const { LoginScreen } = await import("./login-screen");
  await act(async () => {
    render(<LoginScreen />);
  });
}

const devLogin = async () => {
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "개발용 빠른 로그인 (카카오 우회)" }))
  );
};

describe("LoginScreen dev quick login", () => {
  beforeEach(() => {
    posts.length = 0;
    vi.stubEnv("NODE_ENV", "development");
    window.history.replaceState(null, "", "/home");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("signs in to the chosen scenario as it is by default", async () => {
    await openLogin();
    fireEvent.change(screen.getByRole("combobox", { name: "시나리오" }), {
      target: { value: "new-user" },
    });
    await devLogin();
    expect(posts).toEqual([{ scenario: "new-user", reset: false }]);
  });

  it("asks the server to reset the scenario first when checked", async () => {
    await openLogin();
    fireEvent.change(screen.getByRole("combobox", { name: "시나리오" }), {
      target: { value: "new-user" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "처음 상태로 되돌리고 들어가기" }));
    await devLogin();
    expect(posts).toEqual([{ scenario: "new-user", reset: true }]);
  });
});
