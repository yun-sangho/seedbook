import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import type { NotificationPermission } from "@mobile/lib/native/notifications";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationSettingsStore } from "../stores/notification-settings-store";
import { LEGACY_PROMPTED_KEY, notificationAskKey } from "../utils/notification-asks";
import { NotificationPrompt } from "./notification-prompt";

const native = vi.hoisted(() => ({
  app: true,
  permission: "prompt" as NotificationPermission,
  grant: true,
  requested: 0,
}));
vi.mock("@mobile/lib/device", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mobile/lib/device")>()),
  isNativeAppUserAgent: () => native.app,
}));
vi.mock("@mobile/lib/native/notifications", () => ({
  notificationPermission: async () => native.permission,
  requestNotificationPermission: async () => {
    native.requested += 1;
    native.permission = native.grant ? "granted" : "denied";
    return native.grant;
  },
}));

let serverSettings: NotificationSettings;
const puts: NotificationSettings[] = [];

/** 목표 금액을 주면 그 목표 하나가 진행 중인 포트폴리오. */
const portfolio = ({ goalAmount, ...changes }: { goalAmount?: number } & Record<string, unknown>) =>
  ({
    id: "p1",
    goals:
      goalAmount === undefined
        ? []
        : [
            {
              id: "g1",
              seq: 1,
              stages: [{ amount: goalAmount, reachedAt: null }],
              startValue: null,
              startedAt: null,
              endedAt: null,
              plantKind: null,
              wishes: [],
            },
          ],
    driftSince: null,
    allocations: [],
    ...changes,
  }) as never;

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  accountStorage.setItem(STORAGE_MODE_KEY, "cloud");
  Object.assign(native, { app: true, permission: "prompt", grant: true, requested: 0 });
  serverSettings = { ...DEFAULT_NOTIFICATION_SETTINGS };
  puts.length = 0;
  useNotificationSettingsStore.setState({ ...DEFAULT_NOTIFICATION_SETTINGS, unsaved: false });
  usePortfolioStore.setState({ portfolios: [] });
  useRebalancingStore.setState({ sessions: [] });
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if ((init?.method ?? "GET") === "GET") {
      return Response.json({ settings: serverSettings, saved: true });
    }
    const body = JSON.parse(String(init?.body)) as NotificationSettings;
    puts.push(body);
    serverSettings = body;
    return Response.json({ ok: true });
  });
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_000);
  });
}

async function renderPrompt() {
  render(<NotificationPrompt />);
  await settle();
}

describe("NotificationPrompt", () => {
  it("asks about goals once a goal is set, and turns goal alerts on after the system popup", async () => {
    await renderPrompt();
    expect(screen.queryByRole("alertdialog")).toBeNull();

    usePortfolioStore.setState({ portfolios: [portfolio({ goalAmount: 10_000_000 })] });
    await settle();
    expect(screen.getByText("목표에 닿으면 알려 드릴까요?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    await settle();

    expect(native.requested).toBe(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useNotificationSettingsStore.getState().goal).toBe(true);
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("'나중에' turns off only that kind and does not ask again", async () => {
    usePortfolioStore.setState({
      portfolios: [portfolio({ allocations: [{ targetPercent: 60 }] })],
    });
    await renderPrompt();
    expect(screen.getByText("포트폴리오가 기준을 벗어나면 알려 드릴까요?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "나중에" }));
    await settle();

    const settings = useNotificationSettingsStore.getState();
    expect(settings.drift).toBe(false);
    expect(settings.goal).toBe(true);
    expect(settings.rebalancing).toBe(true);
    expect(puts.at(-1)?.drift).toBe(false);
    expect(native.requested).toBe(0);
    expect(accountStorage.getItem(notificationAskKey("drift"))).not.toBeNull();

    usePortfolioStore.setState({
      portfolios: [portfolio({ allocations: [{ targetPercent: 70 }] })],
    });
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("does not show the system popup again once allowed — only turns that kind on", async () => {
    native.permission = "granted";
    useRebalancingStore.setState({ sessions: [{ id: "r1" }] as never });
    await renderPrompt();
    expect(screen.getByText("할 일이 남으면 알려 드릴까요?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    await settle();

    expect(native.requested).toBe(0);
    expect(useNotificationSettingsStore.getState().rebalancing).toBe(true);
    expect(accountStorage.getItem(notificationAskKey("rebalancing"))).not.toBeNull();
  });

  it("uses the server's settings when deciding (turned off on another device → no ask)", async () => {
    serverSettings = { ...DEFAULT_NOTIFICATION_SETTINGS, goal: false };
    usePortfolioStore.setState({ portfolios: [portfolio({ goalAmount: 1 })] });
    await renderPrompt();

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("treats the old one-time prompt as the goal ask", async () => {
    accountStorage.setItem(LEGACY_PROMPTED_KEY, "1");
    usePortfolioStore.setState({
      portfolios: [portfolio({ goalAmount: 1, allocations: [{ targetPercent: 50 }] })],
    });
    await renderPrompt();

    expect(screen.queryByText("목표에 닿으면 알려 드릴까요?")).toBeNull();
    expect(screen.getByText("포트폴리오가 기준을 벗어나면 알려 드릴까요?")).toBeTruthy();
  });

  it("does not ask after the system permission was refused", async () => {
    native.permission = "denied";
    usePortfolioStore.setState({ portfolios: [portfolio({ goalAmount: 1 })] });
    await renderPrompt();

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("does not ask in the browser or when saving only on this device", async () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ goalAmount: 1 })] });
    native.app = false;
    const { unmount } = render(<NotificationPrompt />);
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    unmount();

    native.app = true;
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    await renderPrompt();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).toBeNull();
  });
});
