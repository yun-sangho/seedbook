import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { STORAGE_MODE_KEY } from "@mobile/lib/storage-mode";
import { DEFAULT_NOTIFICATION_SETTINGS } from "@seedbook/domain/notifications";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotificationSettingsStore } from "../stores/notification-settings-store";
import { NotificationRunner } from "./notification-runner";

const native = vi.hoisted(() => ({ registered: [] as string[][] }));
vi.mock("@mobile/lib/native/notifications", () => ({
  clearLocalReminders: async () => undefined,
  onNotificationTap: async () => () => undefined,
  registerPushDevice: async (kinds: string[]) => {
    native.registered.push(kinds);
    return true;
  },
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
  isNativeAppUserAgent: () => true,
}));

beforeEach(async () => {
  // 기기 저장소(테스트 SQLite)는 테스트 사이에 남는다 — 비우고 시작한다.
  await getDeviceStorage().clear();
  __resetAccountForTests();
  await activateAccount("u-1");
  native.registered.length = 0;
  useNotificationSettingsStore.setState({ ...DEFAULT_NOTIFICATION_SETTINGS, unsaved: false });
  vi.stubGlobal("fetch", async () =>
    Response.json({ settings: DEFAULT_NOTIFICATION_SETTINGS, saved: true })
  );
});
afterEach(() => vi.unstubAllGlobals());

async function renderRunner() {
  await act(async () => {
    render(<NotificationRunner />);
  });
}

describe("NotificationRunner push registration", () => {
  it("never registers a local-mode device and removes a token it had (notices stay in the inbox)", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "local");
    await renderRunner();

    expect(native.registered).toEqual([[]]);
  });

  it("registers a cloud-mode device for notices and the asset alerts it turned on", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "cloud");
    await renderRunner();

    expect(native.registered).toEqual([["goal", "drift", "rebalancing", "notice"]]);
  });

  it("keeps a cloud-mode device registered for notices with every asset alert off", async () => {
    accountStorage.setItem(STORAGE_MODE_KEY, "cloud");
    const off = { ...DEFAULT_NOTIFICATION_SETTINGS, goal: false, drift: false, rebalancing: false };
    useNotificationSettingsStore.setState(off);
    vi.stubGlobal("fetch", async () => Response.json({ settings: off, saved: true }));
    await renderRunner();

    expect(native.registered).toEqual([["notice"]]);
  });
});
