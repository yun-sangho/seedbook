import { useEffect } from "react";
import type { Stack as StackView } from "@mobile/app/_stack/stackflow";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/** 화면이 보이는(effect 가 도는) 탭. */
const live = vi.hoisted(() => new Set<string>());

/** 탭 화면 대역: 입력 하나와, 화면이 살아 있는 동안만 도는 구독 하나를 가진다. */
function FakeTab({ name }: { name: string }) {
  useEffect(() => {
    live.add(name);
    return () => {
      live.delete(name);
    };
  }, [name]);
  return <input aria-label={name} />;
}
/** 생체 인증 사용 안내가 묻고 있는지 (안내의 effect 가 도는 동안). */
const offer = vi.hoisted(() => ({ asking: false }));
function FakeBiometricOffer() {
  useEffect(() => {
    offer.asking = true;
    return () => {
      offer.asking = false;
    };
  }, []);
  return null;
}
vi.mock("@mobile/components/mobile/biometric-login", () => ({
  BiometricLoginOffer: () => <FakeBiometricOffer />,
}));
vi.mock("../home/_components/home-mobile", () => ({ HomeMobile: () => <FakeTab name="home" /> }));
vi.mock("../accounts/_components/investment-mobile", () => ({
  InvestmentMobile: () => <FakeTab name="accounts" />,
}));
vi.mock("../rebalancing/_components/rebalancing-home-mobile", () => ({
  RebalancingHomeMobile: () => <FakeTab name="rebalancing" />,
}));
vi.mock("../portfolios/_components/portfolio-list-mobile", () => ({
  PortfolioListMobile: () => <FakeTab name="portfolios" />,
}));
vi.mock("../settings/_components/settings-menu-mobile", () => ({
  SettingsMenuMobile: () => <p>설정 화면</p>,
}));
vi.mock("../settings/_components/storage-mode-mobile", () => ({
  StorageModeMobile: () => <p>저장 위치 화면</p>,
}));
vi.mock("../settings/_components/theme-settings-mobile", () => ({
  ThemeSettingsMobile: () => <p>화면 모드 화면</p>,
}));
vi.mock("@mobile/features/notifications/components/notification-inbox", () => ({
  NotificationInbox: () => <p>알림함 화면</p>,
}));
vi.mock("../settings/_components/notification-settings-mobile", () => ({
  NotificationSettingsMobile: () => <p>알림 설정 화면</p>,
}));
const device = vi.hoisted(() => ({ nativeApp: false }));
vi.mock("@seedbook/domain/app-routes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@seedbook/domain/app-routes")>()),
  isNativeAppUserAgent: () => device.nativeApp,
}));
vi.mock("../settings/_components/data-backup-mobile", () => ({
  DataBackupMobile: () => <p>백업 화면</p>,
}));
vi.mock("../settings/_components/delete-account-mobile", () => ({
  DeleteAccountMobile: () => <p>탈퇴 화면</p>,
}));
vi.mock("@mobile/components/legal-document-view", () => ({
  LegalDocumentView: ({ document, version }: { document: string; version?: string }) => (
    <p>
      {document} 문서 {version ?? "현재"}
    </p>
  ),
}));
vi.mock("../accounts/[id]/_components/account-detail-mobile", () => ({
  AccountDetailMobile: ({ id }: { id: string }) => <p>계좌 {id}</p>,
}));
vi.mock("@mobile/components/mobile/profile-menu", () => ({
  ProfileEditor: () => <p>프로필 편집</p>,
  useSessionUser: () => undefined,
}));

// jsdom 에는 Web Animations 가 없다.
Element.prototype.animate = () =>
  ({ finished: Promise.resolve(), cancel: () => {}, finish: () => {} }) as unknown as Animation;

// `resetModules` 뒤에도 SEED 는 실제 모듈을 한 번만 쓴다 (mock 결과는 초기화되지 않는다). 그러지 않으면
// 테스트마다 앱과 무관한 모듈 수백 개를 다시 불러와, CPU 가 바쁠 때 제한 시간을 넘긴다.
vi.mock("@seed-design/react", (importOriginal) => importOriginal());

// `open` 이 테스트마다 다시 불러올 모듈을 미리 한 번 불러 둔다. 그러지 않으면 화면 전체의 첫 로딩이 첫
// 테스트의 5초 제한 안에서 돌아, CPU 가 바쁠 때 시간을 넘긴다. 시간을 넘긴 테스트는 뒤에서 이어져
// 다음 테스트와 겹치고, 나머지 테스트도 함께 실패한다.
await import("./stackflow");
await import("./stack-control");

type Modules = {
  Stack: typeof StackView;
  control: typeof import("./stack-control");
  actions: typeof import("./stackflow")["actions"];
};

const tick = (ms = 0) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
/** 화면 전환(350ms)이 끝날 때까지. */
const settle = () => tick(500);

/** 스택은 모듈에 하나뿐이라 테스트마다 모듈을 새로 불러온다 (새로고침과 같다). */
async function open(path: string): Promise<Modules> {
  vi.resetModules();
  window.history.replaceState(null, "", path);
  const { Stack, actions } = await import("./stackflow");
  const control = await import("./stack-control");
  render(<Stack initialContext={{ theme: "cupertino" }} />);
  await settle();
  return { Stack, control, actions };
}

const tabButton = (name: string) => screen.getByRole("button", { name });
const visibleInput = (name: string) => screen.queryByRole("textbox", { name });

afterEach(() => {
  live.clear();
  offer.asking = false;
  device.nativeApp = false;
});

describe("switching tabs", () => {
  it("keeps what was typed on a tab while another tab is shown", async () => {
    await open("/accounts");
    fireEvent.change(screen.getByLabelText("accounts"), { target: { value: "메모" } });
    const before = screen.getByLabelText("accounts");

    fireEvent.click(tabButton("리밸런싱"));
    await tick();
    expect(visibleInput("accounts")).toBeNull();
    fireEvent.click(tabButton("계좌"));
    await tick();

    expect(screen.getByLabelText("accounts")).toBe(before);
    expect((visibleInput("accounts") as HTMLInputElement).value).toBe("메모");
  });

  it("stops the effects of hidden tabs and starts them again when shown", async () => {
    await open("/home");
    fireEvent.click(tabButton("포트폴리오"));
    await tick();
    expect([...live]).toEqual(["portfolios"]);

    fireEvent.click(tabButton("홈"));
    await tick();
    expect([...live]).toEqual(["home"]);
  });

  it("does not build a tab until it is opened", async () => {
    await open("/home");

    expect(screen.queryByLabelText("portfolios")).toBeNull();
  });

  it("marks the tab, title and address of the shown tab without adding browser history", async () => {
    await open("/home");
    const length = window.history.length;

    fireEvent.click(tabButton("포트폴리오"));
    await tick();

    expect(screen.getByRole("button", { current: "page" }).textContent).toBe("포트폴리오");
    expect(window.location.pathname).toBe("/portfolios/");
    expect(window.history.length).toBe(length);
  });
});

describe("biometric offer (asked when home is entered)", () => {
  it("asks on home", async () => {
    await open("/home");

    expect(offer.asking).toBe(true);
  });

  it("does not ask on another screen opened first (a link or a notification), only once home is shown", async () => {
    await open("/accounts");
    expect(offer.asking).toBe(false);

    fireEvent.click(tabButton("홈"));
    await tick();

    expect(offer.asking).toBe(true);
  });
});

describe("root app bar (SEED Root Top Navigation)", () => {
  it("puts the title at the left with no back button on a root tab", async () => {
    await open("/accounts");

    expect(screen.queryByRole("button", { name: "뒤로" })).toBeNull();
    const title = screen.getByText("계좌", { selector: "[class*=app-bar-main__title]" });
    expect(title.closest("[class*=app-bar-main__root--theme_android]")).not.toBeNull();
  });

  it("keeps the centered title and back button when a tab is pushed over another screen", async () => {
    const { actions } = await open("/home");
    act(() => actions.push("Tabs", { tab: "portfolios" }));
    await settle();

    const backs = screen.getAllByRole("button", { name: "뒤로" });
    expect(backs.length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "알림" })).toBeNull();
  });

  it("opens the inbox from the bell in the app, and goes back to the tab", async () => {
    device.nativeApp = true;
    const { actions } = await open("/portfolios");

    fireEvent.click(screen.getByRole("button", { name: "알림" }));
    await settle();
    expect(screen.queryByText("알림함 화면")).not.toBeNull();
    expect(window.location.pathname).toBe("/home/notifications/");

    act(() => actions.pop());
    await settle();
    expect(window.location.pathname).toBe("/portfolios/");
  });

  it("opens the inbox by its address, over the home tab", async () => {
    await open("/home/notifications");

    expect(screen.queryByText("알림함 화면")).not.toBeNull();
  });

  it("shows no bell in the browser (notifications come only to the app)", async () => {
    await open("/home");

    expect(screen.queryByRole("button", { name: "알림" })).toBeNull();
  });
});

describe("tab bar", () => {
  it("lists the four tabs and 내 정보 last", async () => {
    await open("/home");

    const nav = screen.getByRole("navigation", { name: "주 메뉴" });
    const labels = [...nav.querySelectorAll("button")].map((button) => button.textContent);
    expect(labels).toEqual(["홈", "계좌", "리밸런싱", "포트폴리오", "내 정보"]);
  });
});

describe("settings entry points", () => {
  it("opens the settings menu as a tab from 내 정보, without a back button or browser history", async () => {
    await open("/portfolios");
    const length = window.history.length;

    fireEvent.click(tabButton("내 정보"));
    await settle();

    expect(screen.queryByText("설정 화면")).not.toBeNull();
    expect(screen.queryByText("프로필 편집")).toBeNull();
    expect(screen.queryByRole("button", { name: "뒤로" })).toBeNull();
    expect(window.location.pathname).toBe("/settings/");
    expect(window.history.length).toBe(length);
  });

  it("keeps the other tabs alive and switches back from the settings tab", async () => {
    await open("/portfolios");
    fireEvent.change(screen.getByRole("textbox", { name: "portfolios" }), {
      target: { value: "그대로" },
    });

    fireEvent.click(tabButton("내 정보"));
    await settle();
    fireEvent.click(tabButton("포트폴리오"));
    await settle();

    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "portfolios" }).value).toBe(
      "그대로"
    );
    expect(window.location.pathname).toBe("/portfolios/");
  });

  it("shows no app bar title on the settings tab (the profile card is at the top)", async () => {
    await open("/settings");

    expect(screen.queryByText("내 정보", { selector: "[class*=app-bar-main__title]" })).toBeNull();
    expect(screen.queryByText("설정", { selector: "[class*=app-bar-main__title]" })).toBeNull();
  });

  it("stacks a settings screen over the settings tab and goes back to it", async () => {
    const { actions } = await open("/settings");

    act(() => actions.push("Theme", {}));
    await settle();
    expect(screen.queryByText("화면 모드 화면")).not.toBeNull();
    expect(window.location.pathname).toBe("/settings/theme/");

    act(() => actions.pop());
    await settle();
    expect(screen.queryByText("설정 화면")).not.toBeNull();
    expect(window.location.pathname).toBe("/settings/");
  });

  it.each([
    ["/settings/profile", "프로필 편집"],
    ["/settings/storage", "저장 위치 화면"],
    ["/settings/theme", "화면 모드 화면"],
    ["/settings/data", "백업 화면"],
    ["/settings/delete-account", "탈퇴 화면"],
    ["/settings/terms", "terms 문서 현재"],
    ["/settings/privacy", "privacy 문서 현재"],
    ["/settings/terms/2026-11-25", "terms 문서 2026-11-25"],
  ])("puts the settings menu under %s", async (path, text) => {
    const { actions } = await open(path);
    expect(screen.queryByText(text)).not.toBeNull();

    act(() => actions.pop());
    await settle();

    expect(window.location.pathname).toBe("/settings/");
  });
});

describe("opening an address", () => {
  it.each([
    ["/home", "home"],
    ["/home/", "home"],
    ["/accounts", "accounts"],
    ["/rebalancing", "rebalancing"],
    ["/portfolios/", "portfolios"],
    ["/home/unknown", "home"],
    ["/somewhere/else", "home"],
  ])("%s shows the %s tab", async (path, tab) => {
    await open(path);

    expect(visibleInput(tab)).not.toBeNull();
    expect(live.size).toBe(1);
  });

  it("opens the settings tab on /settings", async () => {
    await open("/settings");

    expect(screen.queryByText("설정 화면")).not.toBeNull();
    expect(window.location.pathname).toBe("/settings/");
  });

  it("puts the matching tab under a detail", async () => {
    const { actions } = await open("/accounts/a1");
    expect(screen.queryByText("계좌 a1")).not.toBeNull();

    act(() => actions.pop());
    await settle();

    expect(visibleInput("accounts")).not.toBeNull();
    expect(window.location.pathname).toBe("/accounts/");
  });
});

describe("stack control", () => {
  it("opens a screen asked for before the stack is up once it is up (an app opened by a file)", async () => {
    vi.resetModules();
    window.history.replaceState(null, "", "/home");
    const { Stack } = await import("./stackflow");
    const control = await import("./stack-control");
    control.whenStackReady(() => control.openScreen("settings", "DataBackup", {}));

    render(<Stack initialContext={{ theme: "cupertino" }} />);
    await settle();

    expect(screen.getByText("백업 화면")).toBeTruthy();
    expect(window.location.pathname).toBe("/settings/data/");
  });

  it("opens an app path (a link) on top of its tab, so back goes to the tab list", async () => {
    const { actions, control } = await open("/home");

    act(() => {
      control.openAppPath("/accounts/a1");
    });
    await settle();

    expect(screen.queryByText("계좌 a1")).not.toBeNull();
    expect(window.location.pathname).toBe("/accounts/a1/");
    act(() => actions.pop());
    await settle();
    expect(visibleInput("accounts")).not.toBeNull();
  });

  it("opens an app path with the screens it sits on (settings → notifications → drift)", async () => {
    const { actions, control } = await open("/accounts/a1");

    act(() => {
      control.openAppPath("/settings/notifications/drift");
    });
    await settle();

    expect(window.location.pathname).toBe("/settings/notifications/drift/");
    expect(screen.queryByText("계좌 a1")).toBeNull();
    act(() => actions.pop());
    await settle();
    expect(screen.queryByText("알림 설정 화면")).not.toBeNull();
  });

  it("switches the tab for a tab path", async () => {
    const { actions, control } = await open("/home");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    act(() => {
      control.openAppPath("/portfolios");
    });
    await settle();

    expect(screen.queryByText("계좌 a1")).toBeNull();
    expect(visibleInput("portfolios")).not.toBeNull();
    expect(window.location.pathname).toBe("/portfolios/");
  });

  it("matches a static path before a parameter (/rebalancing/new is not a rebalancing id)", async () => {
    const { control } = await open("/home");

    act(() => {
      control.openAppPath("/rebalancing/new");
    });
    await settle();

    expect(control.topScreenName()).toBe("RebalancingNew");
  });

  it("opens a versioned legal document", async () => {
    const { control } = await open("/home");

    act(() => {
      control.openAppPath("/settings/terms/2026-11-01");
    });
    await settle();

    expect(screen.queryByText("terms 문서 2026-11-01")).not.toBeNull();
  });

  it("names the screen on top, not one that is leaving", async () => {
    const { actions, control } = await open("/home");
    expect(control.topScreenName()).toBe("Tabs");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();
    expect(control.topScreenName()).toBe("AccountDetail");

    act(() => {
      control.goBack();
    });

    expect(control.topScreenName()).toBe("Tabs");
  });

  it("switches the root tab from a pushed screen by going back to the root", async () => {
    const { actions, control } = await open("/home");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    act(() => control.switchTab("portfolios"));
    await settle();

    expect(screen.queryByText("계좌 a1")).toBeNull();
    expect(visibleInput("portfolios")).not.toBeNull();
    expect(screen.getByRole("button", { current: "page" }).textContent).toBe("포트폴리오");
    expect(window.location.pathname).toBe("/portfolios/");
  });

  it("goes back one screen, and reports when already at the root", async () => {
    const { actions, control } = await open("/home");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    let first = false;
    act(() => {
      first = control.goBack();
    });
    await settle();

    expect(first).toBe(true);
    expect(visibleInput("home")).not.toBeNull();
    expect(control.goBack()).toBe(false);
  });

  it("goes back one step of a screen with steps before closing the screen", async () => {
    const { actions, control } = await open("/home");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();
    const { stepActions } = await import("./stackflow");
    act(() => stepActions.pushStep({ id: "a1" }));
    await settle();

    act(() => {
      control.goBack();
    });
    await settle();

    expect(control.topScreenName()).toBe("AccountDetail");
    act(() => {
      control.goBack();
    });
    await settle();
    expect(control.topScreenName()).toBe("Tabs");
  });

  it("lets the root screen undo its own state on back before reporting the root", async () => {
    const { control } = await open("/home");
    let focused = true;
    const release = control.setRootBack(() => {
      if (!focused) return false;
      focused = false;
      return true;
    });

    expect(control.goBack()).toBe(true);
    expect(focused).toBe(false);
    expect(control.goBack()).toBe(false);
    release();
  });

  it("pops a pushed screen before asking the root screen", async () => {
    const { actions, control } = await open("/home");
    const rootBack = vi.fn(() => true);
    const release = control.setRootBack(rootBack);
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    act(() => {
      control.goBack();
    });
    await settle();

    expect(rootBack).not.toHaveBeenCalled();
    expect(visibleInput("home")).not.toBeNull();
    release();
    expect(control.goBack()).toBe(false);
  });

  it("returns to the home tab when another account signs in", async () => {
    const { actions, control } = await open("/accounts");
    control.bindStackToAccount("user-a");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    expect(control.isStackOfOtherAccount("user-b")).toBe(true);
    act(() => control.bindStackToAccount("user-b"));
    await settle();

    expect(screen.queryByText("계좌 a1")).toBeNull();
    expect(visibleInput("home")).not.toBeNull();
    expect(window.location.pathname).toBe("/home/");
  });

  it("keeps the screen when the same account comes back", async () => {
    const { actions, control } = await open("/accounts");
    control.bindStackToAccount("user-a");
    act(() => actions.push("AccountDetail", { id: "a1" }));
    await settle();

    expect(control.isStackOfOtherAccount("user-a")).toBe(false);
    act(() => control.bindStackToAccount("user-a"));
    await settle();

    expect(screen.queryByText("계좌 a1")).not.toBeNull();
  });
});
