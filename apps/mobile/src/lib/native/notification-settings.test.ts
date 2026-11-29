import { describe, expect, it } from "vitest";
import {
  type LoadNotificationSettings,
  notificationAuthorization,
  openNotificationSettings,
  requestQuietNotifications,
} from "./notification-settings";

const unavailable: LoadNotificationSettings = async () => null;

function plugin(
  overrides: Partial<
    Record<"status" | "requestProvisional" | "openSettings", () => Promise<unknown>>
  >
) {
  const notImplemented = () =>
    Promise.reject(Object.assign(new Error("not implemented"), { code: "UNIMPLEMENTED" }));
  const load = async () => ({
    plugin: {
      status: overrides.status ?? notImplemented,
      requestProvisional: overrides.requestProvisional ?? notImplemented,
      openSettings: overrides.openSettings ?? notImplemented,
    },
  });
  return load as LoadNotificationSettings;
}

describe("notificationAuthorization", () => {
  it("returns the detailed iOS status, including provisional", async () => {
    const load = plugin({ status: async () => ({ status: "provisional" }) });
    expect(await notificationAuthorization(load)).toBe("provisional");
  });

  it("returns null in the browser or a binary without the plugin", async () => {
    expect(await notificationAuthorization(unavailable)).toBeNull();
  });

  it("returns null when the platform does not implement it (Android)", async () => {
    expect(await notificationAuthorization(plugin({}))).toBeNull();
  });
});

describe("requestQuietNotifications", () => {
  it("returns the status after asking for provisional authorization", async () => {
    const load = plugin({ requestProvisional: async () => ({ status: "provisional" }) });
    expect(await requestQuietNotifications(load)).toBe("provisional");
  });

  it("returns null where provisional does not exist", async () => {
    expect(await requestQuietNotifications(plugin({}))).toBeNull();
    expect(await requestQuietNotifications(unavailable)).toBeNull();
  });
});

describe("openNotificationSettings", () => {
  it("reports whether the settings app opened", async () => {
    expect(
      await openNotificationSettings(plugin({ openSettings: async () => ({ opened: true }) }))
    ).toBe(true);
    expect(
      await openNotificationSettings(plugin({ openSettings: async () => ({ opened: false }) }))
    ).toBe(false);
  });

  it("returns false without the plugin so the caller can fall back", async () => {
    expect(await openNotificationSettings(unavailable)).toBe(false);
    expect(await openNotificationSettings(plugin({}))).toBe(false);
  });
});
