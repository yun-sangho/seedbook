import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevFab from "./dev-fab";

const { reloadApp, restartAppAt, signOutAndReload, posts, session } = vi.hoisted(() => ({
  reloadApp: vi.fn(async () => undefined),
  restartAppAt: vi.fn(async (_path: string) => undefined),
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
  restartAppAt,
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

async function openFab() {
  await act(async () => {
    render(<DevFab />);
  });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "개발 도구" })));
}

/** FAB 를 펼쳐 1단계 항목을 누르고, 열린 상세 화면을 돌려준다. */
async function openPage(item: "유저 상태" | "알림") {
  await openFab();
  await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: item })));
  return within(screen.getByRole("dialog", { name: item }));
}

beforeEach(async () => {
  __resetAccountForTests();
  await activateAccount("u-1");
  reloadApp.mockClear();
  restartAppAt.mockClear();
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
  it("expands into the top-level items without opening anything else", async () => {
    await openFab();
    expect(screen.getByRole("button", { name: "개발 도구" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "유저 상태",
      "알림",
      "오류 화면",
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("folds the items away when tapped again", async () => {
    await openFab();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "개발 도구" })));
    // 닫힘 애니메이션 동안 항목이 남아 있을 수 있어 열림 상태로 본다.
    expect(screen.getByRole("button", { name: "개발 도구" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });

  it("opens each item as its own page and goes back from it", async () => {
    const page = await openPage("알림");
    expect(page.getByRole("radiogroup", { name: "알림 권한 흉내" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /개발 도구/ })).toBeNull();

    await act(async () => fireEvent.click(page.getByRole("button", { name: "닫기" })));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "개발 도구" })).toBeInTheDocument();
  });

  it("shows who is signed in and as which scenario", async () => {
    const page = await openPage("유저 상태");
    const current = within(page.getByRole("region", { name: "지금 계정" }));
    expect(current.getByText("새싹")).toBeInTheDocument();
    expect(current.getByText(/씨앗만 심음 · dev-seed-planted-610cc88b/)).toBeInTheDocument();
    expect(page.getByRole("button", { name: /씨앗만 심음.*지금/ })).toBeInTheDocument();
  });

  it("groups the user states so sign-up states are easy to find, signed out first", async () => {
    const page = await openPage("유저 상태");
    const signUp = within(page.getByRole("region", { name: "가입" }));
    expect(signUp.getAllByRole("button")[0]).toHaveAccessibleName(/^로그인 전/);
    expect(signUp.getByRole("button", { name: /막 가입/ })).toBeInTheDocument();
    const plants = within(page.getByRole("region", { name: "포트폴리오·식물" }));
    expect(plants.getByRole("button", { name: /씨앗만 심음/ })).toBeInTheDocument();
    const others = within(page.getByRole("region", { name: "그 밖의 상태" }));
    expect(others.getByRole("button", { name: /기존 dev 사용자/ })).toBeInTheDocument();
  });

  it("lists the states by name only, without description text", async () => {
    const page = await openPage("유저 상태");
    expect(page.getByRole("button", { name: "막 가입 (약관 동의 전)" })).toBeInTheDocument();
    expect(page.getByRole("button", { name: "로그인 전" })).toBeInTheDocument();
    expect(page.queryByText(/처음 상태로 들어가요/)).toBeNull();
  });

  it("lists the notification tools by name only until one is used", async () => {
    const page = await openPage("알림");
    expect(page.getByRole("radio", { name: "허용" })).toBeInTheDocument();
    expect(page.getByRole("button", { name: "예시 알림 넣기" })).toBeInTheDocument();
    expect(page.getByRole("button", { name: "예시 공지 넣기" })).toBeInTheDocument();
    await act(async () =>
      fireEvent.click(page.getByRole("button", { name: "알림 안내 다시 받기" }))
    );
    expect(page.getByRole("button", { name: /알림 안내 다시 받기.*지웠어요/ })).toBeInTheDocument();
  });

  it("signs in again as the picked scenario", async () => {
    const page = await openPage("유저 상태");
    await act(async () =>
      fireEvent.click(page.getByRole("button", { name: /막 가입 \(약관 동의 전\)/ }))
    );
    expect(posts).toEqual([{ scenario: "new-user" }]);
  });

  it("goes back to the first state of the scenario already in use", async () => {
    const page = await openPage("유저 상태");
    await act(async () => fireEvent.click(page.getByRole("button", { name: /씨앗만 심음.*지금/ })));
    expect(posts).toEqual([{ scenario: "seed-planted" }]);
  });

  it("signs in to a scenario from the login screen too", async () => {
    session.current = null;
    const page = await openPage("유저 상태");
    expect(
      within(page.getByRole("region", { name: "지금 계정" })).getByText("로그인 전")
    ).toBeInTheDocument();
    await act(async () => fireEvent.click(page.getByRole("button", { name: /기존 dev 사용자/ })));
    expect(posts).toEqual([{ scenario: "dev" }]);
  });

  it("picks the pretend notification permission from a radio list", async () => {
    const page = await openPage("알림");
    const permission = within(page.getByRole("radiogroup", { name: "알림 권한 흉내" }));
    expect(permission.getAllByRole("radio")).toHaveLength(3);
    expect(permission.queryByRole("radio", { name: /흉내 안 함/ })).toBeNull();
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

  it("signs out when the signed-out state is picked", async () => {
    const page = await openPage("유저 상태");
    await act(async () => fireEvent.click(page.getByRole("button", { name: /^로그인 전/ })));
    expect(signOutAndReload).toHaveBeenCalled();
    expect(posts).toEqual([]);
  });

  it("opens the login screen fresh when the signed-out state is picked while signed out", async () => {
    session.current = null;
    window.history.replaceState(null, "", "/settings");
    const page = await openPage("유저 상태");
    await act(async () => fireEvent.click(page.getByRole("button", { name: /^로그인 전/ })));
    expect(signOutAndReload).not.toHaveBeenCalled();
    expect(restartAppAt).toHaveBeenCalledWith("/home");
  });

  it("marks the signed-out state as current on the login screen and keeps account-only tools off", async () => {
    session.current = null;
    const states = await openPage("유저 상태");
    expect(states.getByRole("button", { name: /^로그인 전.*지금/ })).toBeInTheDocument();
    await act(async () => fireEvent.click(states.getByRole("button", { name: "닫기" })));

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "개발 도구" })));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "알림" })));
    const notifications = within(screen.getByRole("dialog", { name: "알림" }));
    expect(notifications.getByRole("radiogroup", { name: "알림 권한 흉내" })).toBeInTheDocument();
    expect(notifications.queryByRole("button", { name: /예시 알림 넣기/ })).toBeNull();
  });
});
