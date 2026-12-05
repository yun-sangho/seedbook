import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import type { NotificationPermission } from "@mobile/lib/native/notifications";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from "@seedbook/domain/notifications";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationSettingsStore } from "../stores/notification-settings-store";
import {
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
  requestNotificationAsk,
} from "../utils/notification-asks";
import { NotificationPrompt } from "./notification-prompt";

const native = vi.hoisted(() => ({
  app: true,
  permission: "prompt" as NotificationPermission,
  grant: true,
  requested: 0,
}));
// 네이티브 앱인 척하므로 기기 저장소는 SQLite 다 — 테스트용 메모리 SQLite 를 연다 (열지 못하면 앱이 막힌다).
vi.mock("@mobile/lib/native/device-db/capacitor-driver", async () => {
  const { createNodeSqliteDriver } = await import(
    "@mobile/lib/native/device-db/testing/node-sqlite-driver"
  );
  return {
    openCapacitorSqlDriver: async () => createNodeSqliteDriver(),
    openCapacitorSnapshotStore: async () => null,
  };
});
vi.mock("@seedbook/domain/app-routes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@seedbook/domain/app-routes")>()),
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
  // 기기 저장소(테스트 SQLite)는 테스트 사이에 남는다 — 비우고 시작한다.
  await getDeviceStorage().clear();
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
  /** 목표·비중·리밸런싱이 모두 있는 계정 (기존 계정·새 기기·시나리오 리셋 뒤 홈). */
  const everythingSet = () => {
    usePortfolioStore.setState({
      portfolios: [portfolio({ goalAmount: 10_000_000, allocations: [{ targetPercent: 60 }] })],
    });
    useRebalancingStore.setState({ sessions: [{ id: "r1" }] as never });
  };

  async function ask(kind: Parameters<typeof requestNotificationAsk>[0]) {
    act(() => requestNotificationAsk(kind));
    await settle();
  }

  it("does not ask on opening the app, even when goals, weights and rebalancing are already set", async () => {
    everythingSet();
    await renderPrompt();
    expect(screen.queryByRole("alertdialog")).toBeNull();

    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("drift"))).toBeNull();
  });

  it("does not ask when the data changes without the user's action (sync, mode switch)", async () => {
    await renderPrompt();
    everythingSet();
    await settle();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("asks about goals right after a goal is saved, and turns goal alerts on after the system popup", async () => {
    await renderPrompt();
    await ask("goal");
    expect(screen.getByText("목표에 닿으면 알려 드릴까요?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    await settle();

    expect(native.requested).toBe(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useNotificationSettingsStore.getState().goal).toBe(true);
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("'나중에' turns off only that kind and does not ask again", async () => {
    await renderPrompt();
    await ask("drift");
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

    await ask("drift");
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("does not ask again about other kinds once alerts are allowed — they are already on", async () => {
    await renderPrompt();
    await ask("goal");
    fireEvent.click(screen.getByRole("button", { name: "알림 받기" }));
    await settle();
    expect(native.permission).toBe("granted");

    await ask("drift");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await ask("rebalancing");
    expect(screen.queryByRole("alertdialog")).toBeNull();

    const settings = useNotificationSettingsStore.getState();
    expect(settings.drift).toBe(true);
    expect(settings.rebalancing).toBe(true);
    expect(accountStorage.getItem(notificationAskKey("drift"))).not.toBeNull();
    expect(accountStorage.getItem(notificationAskKey("rebalancing"))).not.toBeNull();
  });

  it("asks the other kinds after '나중에', while the system permission is still undecided", async () => {
    await renderPrompt();
    await ask("goal");
    fireEvent.click(screen.getByRole("button", { name: "나중에" }));
    await settle();

    await ask("drift");
    expect(screen.getByText("포트폴리오가 기준을 벗어나면 알려 드릴까요?")).toBeTruthy();
  });

  it("asks the next requested kind after the first one is answered", async () => {
    await renderPrompt();
    act(() => {
      requestNotificationAsk("goal");
      requestNotificationAsk("drift");
    });
    await settle();
    expect(screen.getByText("목표에 닿으면 알려 드릴까요?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "나중에" }));
    await settle();
    expect(screen.getByText("포트폴리오가 기준을 벗어나면 알려 드릴까요?")).toBeTruthy();
  });

  it("uses the server's settings when deciding (turned off on another device → no ask)", async () => {
    serverSettings = { ...DEFAULT_NOTIFICATION_SETTINGS, goal: false };
    await renderPrompt();
    await ask("goal");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("treats the old one-time prompt as the goal ask", async () => {
    accountStorage.setItem(LEGACY_PROMPTED_KEY, "1");
    await renderPrompt();
    await ask("goal");

    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("does not ask after the system permission was refused", async () => {
    native.permission = "denied";
    await renderPrompt();
    await ask("goal");

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).not.toBeNull();
  });

  it("does not ask in the browser or when saving only on this device", async () => {
    native.app = false;
    const { unmount } = render(<NotificationPrompt />);
    await settle();
    await ask("goal");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    unmount();

    native.app = true;
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    await renderPrompt();
    await ask("goal");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(accountStorage.getItem(notificationAskKey("goal"))).toBeNull();
  });
});
