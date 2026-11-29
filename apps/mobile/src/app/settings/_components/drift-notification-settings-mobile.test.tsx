import { useNotificationSettingsStore } from "@mobile/features/notifications/stores/notification-settings-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { DEFAULT_NOTIFICATION_SETTINGS } from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DriftNotificationSettingsMobile } from "./drift-notification-settings-mobile";

let serverSettings = DEFAULT_NOTIFICATION_SETTINGS;

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  serverSettings = DEFAULT_NOTIFICATION_SETTINGS;
  useNotificationSettingsStore.setState({ ...DEFAULT_NOTIFICATION_SETTINGS, unsaved: false });
  usePortfolioStore.setState({
    portfolios: [
      { id: "p1", name: "안정형", plantName: "", driftMode: "absolute", driftThresholdPercent: 5 },
      { id: "p2", name: "성장형", plantName: "", driftMode: "relative", driftThresholdPercent: 20 },
    ] as never,
  });
  vi.stubGlobal("fetch", async () => Response.json({ settings: serverSettings, saved: true }));
});
afterEach(() => vi.unstubAllGlobals());

async function renderPage() {
  await act(async () => {
    render(<DriftNotificationSettingsMobile />);
  });
}

describe("DriftNotificationSettingsMobile", () => {
  it("picks how often to repeat from a radio list", async () => {
    await renderPage();

    const repeat = within(screen.getByRole("radiogroup", { name: "계속 벗어나 있으면" }));
    expect(repeat.getAllByRole("radio")).toHaveLength(4);
    expect(repeat.getByRole("radio", { name: "한 번만" })).toHaveProperty("checked", true);

    await act(async () => {
      fireEvent.click(repeat.getByRole("radio", { name: "3일마다" }));
    });

    expect(useNotificationSettingsStore.getState().driftRepeat).toBe("every3days");
  });

  it("lists every portfolio with its own switch, on by default", async () => {
    await renderPage();

    const portfolios = within(screen.getByRole("region", { name: "포트폴리오별" }));
    expect(portfolios.getByRole("switch", { name: /안정형/ })).toHaveProperty("checked", true);
    expect(portfolios.getByRole("switch", { name: /성장형/ })).toHaveProperty("checked", true);
  });

  it("turns one portfolio off", async () => {
    await renderPage();

    await act(async () => {
      fireEvent.click(screen.getByRole("switch", { name: /성장형/ }));
    });

    expect(useNotificationSettingsStore.getState().mutedPortfolioIds).toEqual(["p2"]);
  });
});
