import { describe, expect, it, vi } from "vitest";
import {
  checkUpdateRequired,
  createStoreOpener,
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

describe("createStoreOpener", () => {
  function opener(overrides: { bundled?: boolean; platform?: "ios" | "android" | null } = {}) {
    const openUrl = vi.fn();
    const open = createStoreOpener({
      bundled: () => overrides.bundled ?? true,
      platform: () => (overrides.platform === undefined ? "ios" : overrides.platform),
      openUrl,
    });
    return { open, openUrl };
  }

  it("opens the App Store page of this app on iPhone", () => {
    const { open, openUrl } = opener();

    open();

    expect(openUrl).toHaveBeenCalledWith("itms-apps://apps.apple.com/app/id6840283633");
  });

  it("opens the Play Store page on Android", () => {
    const { open, openUrl } = opener({ platform: "android" });

    open();

    expect(openUrl).toHaveBeenCalledWith(
      "https://play.google.com/store/apps/details?id=ing.boogie.seedbook"
    );
  });

  it("never opens the store in the browser or dev server (not the bundled app)", () => {
    const { open, openUrl } = opener({ bundled: false });

    open();

    expect(openUrl).not.toHaveBeenCalled();
  });

  it("does nothing on an unknown platform", () => {
    const { open, openUrl } = opener({ platform: null });

    open();

    expect(openUrl).not.toHaveBeenCalled();
  });
});
