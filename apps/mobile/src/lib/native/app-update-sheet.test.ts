import { describe, expect, it, vi } from "vitest";
import { hasNativeAppUpdatePlugin, openInAppUpdate } from "./app-update-sheet";

describe("hasNativeAppUpdatePlugin", () => {
  it("finds the plugin in a binary that has it", () => {
    expect(
      hasNativeAppUpdatePlugin({
        isNativePlatform: () => true,
        isPluginAvailable: (name) => name === "SeedbookAppUpdate",
      })
    ).toBe(true);
  });

  it("is false in an older binary without the plugin (1.0.0)", () => {
    expect(
      hasNativeAppUpdatePlugin({ isNativePlatform: () => true, isPluginAvailable: () => false })
    ).toBe(false);
  });

  it("is false in the browser", () => {
    expect(hasNativeAppUpdatePlugin()).toBe(false);
  });
});

describe("openInAppUpdate", () => {
  it("passes the App Store id to the in-app store sheet", async () => {
    const openUpdate = vi.fn(async () => ({ opened: true }));

    const opened = await openInAppUpdate("6840283633", async () => ({ plugin: { openUpdate } }));

    expect(opened).toBe(true);
    expect(openUpdate).toHaveBeenCalledWith({ appStoreId: "6840283633" });
  });

  it("reports false when the plugin is missing", async () => {
    expect(await openInAppUpdate("6840283633", async () => null)).toBe(false);
  });

  it("reports false when the sheet could not be shown", async () => {
    const openUpdate = vi.fn(async () => ({ opened: false }));

    expect(await openInAppUpdate("6840283633", async () => ({ plugin: { openUpdate } }))).toBe(
      false
    );
  });

  it("reports false when the plugin fails", async () => {
    const openUpdate = vi.fn(async () => {
      throw new Error("not implemented");
    });

    expect(await openInAppUpdate("6840283633", async () => ({ plugin: { openUpdate } }))).toBe(
      false
    );
  });
});
