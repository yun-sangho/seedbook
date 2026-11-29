import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevFab from "./dev-fab";

const { reloadApp, signOutAndReload, posts, session } = vi.hoisted(() => ({
  reloadApp: vi.fn(async () => undefined),
  signOutAndReload: vi.fn(async () => undefined),
  posts: [] as unknown[],
  session: {
    current: { user: { id: "dev-seed-planted-610cc88b", name: "새싹" } } as {
      user: { id: string; name: string };
    } | null,
  },
}));
vi.mock("@mobile/lib/device-storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device-storage")>()),
  reloadApp,
}));
vi.mock("@mobile/lib/sign-out", () => ({ signOutAndReload }));
vi.mock("@mobile/lib/auth-client", () => ({
  useSession: () => ({ data: session.current, isPending: false }),
}));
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
        { name: "seed-planted", label: "씨앗만 심음", description: "" },
      ],
    });
  },
}));

async function openSheet() {
  await act(async () => {
    render(<DevFab />);
  });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "개발 도구" })));
}

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  reloadApp.mockClear();
  signOutAndReload.mockClear();
  posts.length = 0;
  session.current = { user: { id: "dev-seed-planted-610cc88b", name: "새싹" } };
  window.history.replaceState(null, "", "/home");
  // biome-ignore lint/suspicious/noDocumentCookie: 테스트가 개발용 흉내 상태를 정한다.
  document.cookie = "seedbook.devNotifications=prompt; path=/";
});
afterEach(() => {
  // biome-ignore lint/suspicious/noDocumentCookie: 테스트가 남긴 개발용 쿠키를 지운다.
  document.cookie = "seedbook.devNotifications=; path=/; max-age=0";
});

describe("DevFab", () => {
  it("hides the button while its sheet is open", async () => {
    await openSheet();
    expect(screen.queryByRole("button", { name: "개발 도구" })).toBeNull();
  });

  it("shows who is signed in and as which scenario", async () => {
    await openSheet();
    const scenario = within(screen.getByRole("region", { name: "시나리오" }));
    expect(scenario.getByText(/지금: 새싹 · 씨앗만 심음/)).toBeInTheDocument();
    expect(scenario.getByRole("button", { name: /씨앗만 심음 \(지금\)/ })).toBeInTheDocument();
  });

  it("signs in again as the picked scenario", async () => {
    await openSheet();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: /막 가입 \(약관 동의 전\)/ }))
    );
    expect(posts).toEqual([{ scenario: "new-user" }]);
  });

  it("picks the pretend notification permission from a radio list", async () => {
    await openSheet();
    const permission = within(screen.getByRole("radiogroup", { name: "알림 권한 흉내" }));
    expect(permission.getAllByRole("radio")).toHaveLength(4);
    expect(permission.getByRole("radio", { name: /아직 정하지 않음/ })).toHaveProperty(
      "checked",
      true
    );

    await act(async () => {
      fireEvent.click(permission.getByRole("radio", { name: /거절/ }));
    });

    expect(document.cookie).toContain("seedbook.devNotifications=denied");
    expect(reloadApp).toHaveBeenCalled();
  });

  it("signs out", async () => {
    await openSheet();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "로그아웃" })));
    expect(signOutAndReload).toHaveBeenCalled();
  });

  it("keeps account-only tools off on the login screen", async () => {
    session.current = null;
    await openSheet();
    expect(screen.getByText("로그인하지 않았어요")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "로그아웃" })).toBeNull();
    expect(screen.queryByRole("button", { name: /예시 알림 넣기/ })).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "알림 권한 흉내" })).toBeInTheDocument();
  });
});
