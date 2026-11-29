import { describe, expect, it, vi } from "vitest";
import { type LoadPrivacyScreen, setPrivacyScreen } from "./privacy-screen";

describe("setPrivacyScreen", () => {
  it("tells the native shell whether to cover the app switcher snapshot", async () => {
    const calls: boolean[] = [];
    const load: LoadPrivacyScreen = async () => ({
      plugin: {
        setEnabled: async ({ enabled }) => {
          calls.push(enabled);
        },
      },
    });
    await setPrivacyScreen(true, load);
    await setPrivacyScreen(false, load);
    expect(calls).toEqual([true, false]);
  });

  it("does nothing in the browser or a binary without the plugin", async () => {
    await expect(setPrivacyScreen(true, async () => null)).resolves.toBeUndefined();
  });

  it("does not throw when the native call fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const load: LoadPrivacyScreen = async () => ({
      plugin: { setEnabled: () => Promise.reject(new Error("boom")) },
    });
    await expect(setPrivacyScreen(true, load)).resolves.toBeUndefined();
    warn.mockRestore();
  });
});
