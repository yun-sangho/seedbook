import { useNotificationSettingsStore } from "@mobile/features/notifications/stores/notification-settings-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import type { NotificationPermission } from "@mobile/lib/native/notifications";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import { DEFAULT_NOTIFICATION_SETTINGS } from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationSettingsMobile } from "./notification-settings-mobile";

let serverSettings = DEFAULT_NOTIFICATION_SETTINGS;

const native = vi.hoisted(() => ({
  permission: "granted" as NotificationPermission,
  ios: true,
  openedSettings: 0,
}));
vi.mock("@mobile/lib/native/notifications", () => ({
  notificationPermission: async () => native.permission,
  requestNotificationPermission: async () => true,
  openAppSettings: () => {
    native.openedSettings += 1;
  },
}));
vi.mock("@mobile/lib/device", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device")>()),
  isIosAppUserAgent: () => native.ios,
}));
const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ push }),
}));

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  accountStorage.setItem(STORAGE_MODE_KEY, "cloud");
  Object.assign(native, { permission: "granted", ios: true, openedSettings: 0 });
  useNotificationSettingsStore.setState({ ...DEFAULT_NOTIFICATION_SETTINGS, unsaved: false });
  usePortfolioStore.setState({
    portfolios: [
      { id: "p1", name: "안정형", plantName: "", driftMode: "absolute", driftThresholdPercent: 5 },
    ] as never,
  });
  serverSettings = DEFAULT_NOTIFICATION_SETTINGS;
  vi.stubGlobal("fetch", async () => Response.json({ settings: serverSettings, saved: true }));
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderScreen() {
  await act(async () => {
    render(<NotificationSettingsMobile />);
  });
}

const switchOf = (name: string) => screen.getByRole("switch", { name: new RegExp(name) });

describe("NotificationSettingsMobile", () => {
  it("groups the settings into goal, drift and rebalancing sections", async () => {
    await renderScreen();

    const section = (name: string) => within(screen.getByRole("region", { name }));
    expect(section("목표").getByRole("switch", { name: /목표에 닿았을 때/ })).toBeTruthy();
    expect(section("포트폴리오").getByRole("switch", { name: /기준을 벗어났을 때/ })).toBeTruthy();
    expect(section("리밸런싱").getByRole("switch", { name: /할 일이 남았을 때/ })).toBeTruthy();
  });

  it("keeps the drift switch and its criteria together, with the details behind one row", async () => {
    await renderScreen();

    const drift = within(screen.getByRole("region", { name: "포트폴리오" }));
    expect(drift.getByRole("button", { name: /알림 기준/ })).toBeTruthy();
    expect(drift.getByText("반복 안 함 · 포트폴리오 1개 중 1개")).toBeTruthy();
    expect(screen.getAllByRole("switch")).toHaveLength(3);
    expect(screen.queryByText("며칠째에")).toBeNull();
  });

  it("opens the criteria page (repeat and per portfolio) from the row", async () => {
    push.mockReset();
    await renderScreen();

    fireEvent.click(screen.getByRole("button", { name: /알림 기준/ }));

    expect(push).toHaveBeenCalledWith("NotificationDriftSettings", {});
  });

  it("turns every portfolio back on when drift alerts are turned on", async () => {
    serverSettings = { ...DEFAULT_NOTIFICATION_SETTINGS, drift: false, mutedPortfolioIds: ["p1"] };
    useNotificationSettingsStore.setState({ drift: false, mutedPortfolioIds: ["p1"] });
    await renderScreen();

    await act(async () => {
      fireEvent.click(switchOf("기준을 벗어났을 때"));
    });

    const settings = useNotificationSettingsStore.getState();
    expect(settings.drift).toBe(true);
    expect(settings.mutedPortfolioIds).toEqual([]);
  });

  it("hides the drift details item when drift alerts are off", async () => {
    serverSettings = { ...DEFAULT_NOTIFICATION_SETTINGS, drift: false };
    useNotificationSettingsStore.setState({ drift: false });
    await renderScreen();

    expect(screen.queryByRole("button", { name: /알림 기준/ })).toBeNull();
  });

  it("keeps the switches usable when notifications are blocked (they decide what the inbox keeps)", async () => {
    native.permission = "denied";
    await renderScreen();

    expect(switchOf("목표에 닿았을 때")).toHaveProperty("disabled", false);
    expect(switchOf("할 일이 남았을 때")).toHaveProperty("disabled", false);
    expect(screen.getByText(/알림함에서만 볼 수 있어요/)).toBeTruthy();

    fireEvent.click(screen.getByText("휴대폰 설정 열기"));
    expect(native.openedSettings).toBe(1);
  });

  it("explains where to allow it when the phone settings cannot be opened from the app", async () => {
    native.permission = "denied";
    native.ios = false;
    await renderScreen();

    expect(screen.queryByText("휴대폰 설정 열기")).toBeNull();
    expect(screen.getByText(/휴대폰 설정 → 씨드북 → 알림/)).toBeTruthy();
  });

  it("says alerts come in the app outside the app, keeping the switches usable", async () => {
    native.permission = "unavailable";
    await renderScreen();

    expect(switchOf("목표에 닿았을 때")).toHaveProperty("disabled", false);
    expect(screen.getByText("알림은 씨드북 앱에서 받을 수 있어요.")).toBeTruthy();
  });

  it("keeps the switches usable once allowed", async () => {
    await renderScreen();

    expect(switchOf("목표에 닿았을 때")).toHaveProperty("disabled", false);
    expect(screen.queryByText("휴대폰 설정 열기")).toBeNull();
  });

  it("lets local-mode users allow notifications for notices, without asset alert switches", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    native.permission = "prompt";
    await renderScreen();

    expect(screen.getByText("허용하면 공지를 알림으로 받아요")).toBeTruthy();
    expect(screen.getByText(/클라우드에 저장할 때 받을 수 있어요/)).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("shows local-mode users where to allow blocked notifications", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    native.permission = "denied";
    await renderScreen();

    fireEvent.click(screen.getByText("휴대폰 설정 열기"));
    expect(native.openedSettings).toBe(1);
  });
});
