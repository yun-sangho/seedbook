import { describe, expect, it, vi } from "vitest";
import {
  checkUpdateRequired,
  createStoreLauncher,
  fetchAppConfig,
  storeOpenUrlFor,
} from "./app-update";

const config = { minSupportedVersion: "1.2.0", latestVersion: "1.3.0" };

describe("checkUpdateRequired", () => {
  it("blocks a bundled app older than the minimum supported version", async () => {
    const required = await checkUpdateRequired({
      bundled: true,
      appVersion: "1.1.0",
      fetchConfig: async () => config,
    });

    expect(required).toBe(true);
  });

  it("lets a bundled app at the minimum version through", async () => {
    const required = await checkUpdateRequired({
      bundled: true,
      appVersion: "1.2.0",
      fetchConfig: async () => config,
    });

    expect(required).toBe(false);
  });

  it("never blocks the browser or the old app shell (their screens come from the server)", async () => {
    const fetchConfig = vi.fn(async () => config);

    const required = await checkUpdateRequired({
      bundled: false,
      appVersion: "0.0.1",
      fetchConfig,
    });

    expect(required).toBe(false);
    expect(fetchConfig).not.toHaveBeenCalled();
  });

  it("does not block when the config could not be fetched (offline)", async () => {
    const required = await checkUpdateRequired({
      bundled: true,
      appVersion: "0.0.1",
      fetchConfig: async () => null,
    });

    expect(required).toBe(false);
  });
});

describe("fetchAppConfig", () => {
  it("reads the server's versions", async () => {
    const fetchImpl = vi.fn(async () => Response.json(config));

    expect(await fetchAppConfig(fetchImpl)).toEqual(config);
    expect(fetchImpl).toHaveBeenCalledWith("/api/app-config", expect.anything());
  });

  it("returns null on a server error", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad gateway", { status: 502 }));

    expect(await fetchAppConfig(fetchImpl)).toBeNull();
  });

  it("returns null on a network error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("Load failed");
    });

    expect(await fetchAppConfig(fetchImpl)).toBeNull();
  });
});

describe("storeOpenUrlFor", () => {
  it("opens the App Store app directly on iPhone", () => {
    expect(storeOpenUrlFor("ios")).toBe("itms-apps://apps.apple.com/app/id6840283633");
  });

  it("opens the Play Store page on Android (the Play app takes the link)", () => {
    expect(storeOpenUrlFor("android")).toBe(
      "https://play.google.com/store/apps/details?id=ing.boogie.seedbook"
    );
  });
});

describe("createStoreLauncher", () => {
  function launcher(
    overrides: {
      bundled?: boolean;
      platform?: "ios" | "android" | null;
      openInApp?: () => Promise<boolean>;
    } = {}
  ) {
    const openUrl = vi.fn();
    const store = createStoreLauncher({
      bundled: () => overrides.bundled ?? true,
      platform: () => (overrides.platform === undefined ? "ios" : overrides.platform),
      openInApp: overrides.openInApp ?? (async () => false),
      openUrl,
    });
    return { store, openUrl };
  }

  it("opens the store right away the first time the update screen shows", async () => {
    const { store, openUrl } = launcher();

    await store.openOnLaunch();

    expect(openUrl).toHaveBeenCalledWith("itms-apps://apps.apple.com/app/id6840283633");
  });

  it("does not open the store again when the user comes back to the app", async () => {
    const { store, openUrl } = launcher();

    await store.openOnLaunch();
    await store.openOnLaunch();

    expect(openUrl).toHaveBeenCalledTimes(1);
  });

  it("still opens the store whenever the user taps the update button", async () => {
    const { store, openUrl } = launcher({ platform: "android" });

    await store.openOnLaunch();
    await store.open();

    expect(openUrl).toHaveBeenCalledTimes(2);
    expect(openUrl).toHaveBeenLastCalledWith(
      "https://play.google.com/store/apps/details?id=ing.boogie.seedbook"
    );
  });

  it("never opens the store in the browser or dev server (not the bundled app)", async () => {
    const { store, openUrl } = launcher({ bundled: false });

    await store.openOnLaunch();
    await store.open();

    expect(openUrl).not.toHaveBeenCalled();
  });

  it("does nothing on an unknown platform", async () => {
    const { store, openUrl } = launcher({ platform: null });

    await store.openOnLaunch();

    expect(openUrl).not.toHaveBeenCalled();
  });

  it("shows the in-app update (App Store sheet, Play in-app update) when the binary has it", async () => {
    const openInApp = vi.fn(async () => true);
    const { store, openUrl } = launcher({ openInApp });

    await store.openOnLaunch();

    expect(openInApp).toHaveBeenCalledTimes(1);
    expect(openUrl).not.toHaveBeenCalled();
  });

  it("falls back to the store page when the in-app update is not there (older binary)", async () => {
    const { store, openUrl } = launcher({ openInApp: async () => false });

    await store.open();

    expect(openUrl).toHaveBeenCalledWith("itms-apps://apps.apple.com/app/id6840283633");
  });

  it("does not try the in-app update outside the bundled app", async () => {
    const openInApp = vi.fn(async () => true);
    const { store } = launcher({ bundled: false, openInApp });

    await store.openOnLaunch();

    expect(openInApp).not.toHaveBeenCalled();
  });
});
