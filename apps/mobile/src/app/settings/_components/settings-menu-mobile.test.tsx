import { ThemeProvider } from "@mobile/components/theme-provider";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsMenuMobile } from "./settings-menu-mobile";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  storageMode: "local" as "local" | "cloud",
}));

vi.mock("@seed-design/react", (importOriginal) => importOriginal());
vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push: mocks.push }) }));
vi.mock("@mobile/components/mobile/profile-menu", () => ({
  SessionUserAvatar: () => <span>아바타</span>,
  useSessionUser: () => ({ id: "u-1", name: "푸른 새싹", image: null }),
}));
vi.mock("@mobile/components/mobile/biometric-login", () => ({
  BiometricSettingItem: () => <li>Face ID 사용</li>,
}));
vi.mock("@mobile/lib/storage-mode", () => ({ getStorageMode: () => mocks.storageMode }));
vi.mock("@mobile/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));

function renderMenu() {
  return render(
    <ThemeProvider>
      <SettingsMenuMobile />
    </ThemeProvider>
  );
}

const section = (name: string) => screen.getByRole("region", { name });
const sectionTitles = () =>
  screen.getAllByRole("region").map((region) => within(region).getByRole("heading").textContent);

describe("SettingsMenuMobile", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.storageMode = "local";
    window.localStorage.clear();
    window.matchMedia = vi.fn((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });

  it("shows the profile card first, then app, data, account and info sections", () => {
    renderMenu();

    expect(screen.getByRole("button", { name: /푸른 새싹/ })).toBeInTheDocument();
    expect(sectionTitles()).toEqual(["앱", "데이터", "계정", "정보"]);
  });

  it("shows the screen mode in the app section, with the current choice", () => {
    window.localStorage.setItem("seedbook.theme", "dark");
    renderMenu();

    expect(within(section("앱")).getByRole("button", { name: /화면 모드/ })).toHaveTextContent(
      "어둡게"
    );
  });

  it("lists each section's items", () => {
    renderMenu();

    expect(within(section("데이터")).getByRole("button", { name: /저장 위치/ })).toBeVisible();
    expect(within(section("데이터")).getByRole("button", { name: /백업/ })).toBeVisible();
    for (const name of ["로그인 수단", "로그아웃", "탈퇴하기"]) {
      expect(within(section("계정")).getByRole("button", { name: new RegExp(name) })).toBeVisible();
    }
    for (const name of ["이용약관", "개인정보처리방침"]) {
      expect(within(section("정보")).getByRole("button", { name: new RegExp(name) })).toBeVisible();
    }
  });

  it.each([
    [/푸른 새싹/, "Profile"],
    [/화면 모드/, "Theme"],
    [/저장 위치/, "StorageMode"],
    [/백업/, "DataBackup"],
    [/로그인 수단/, "LoginMethods"],
    [/탈퇴하기/, "DeleteAccount"],
    [/이용약관/, "Terms"],
    [/개인정보처리방침/, "Privacy"],
  ])("opens the %s screen", (name, activity) => {
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name }));

    expect(mocks.push).toHaveBeenCalledWith(activity, {});
  });

  it("shows the current storage mode on its row", () => {
    mocks.storageMode = "cloud";
    renderMenu();

    expect(screen.getByRole("button", { name: /저장 위치/ })).toHaveTextContent("클라우드에 저장");
  });

  it("puts the Face ID switch (app lock and biometric login together) in the account section, right after login options", () => {
    renderMenu();

    const account = section("계정");
    expect(within(section("앱")).queryByText("Face ID 사용")).toBeNull();
    const rows = within(account)
      .getAllByRole("listitem")
      .map((row) => row.textContent ?? "");
    const loginMethods = rows.findIndex((text) => text.includes("로그인 수단"));
    expect(loginMethods).toBeGreaterThanOrEqual(0);
    expect(rows[loginMethods + 1]).toBe("Face ID 사용");
  });
});
