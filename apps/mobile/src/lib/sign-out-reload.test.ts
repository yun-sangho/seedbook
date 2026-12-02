// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

const restartAppAt = vi.fn(async (_path: string) => undefined);
const bundled = vi.hoisted(() => ({ value: false }));

vi.mock("./device-storage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./device-storage")>()),
  restartAppAt: (path: string) => restartAppAt(path),
}));

vi.mock("./native/bundled-app", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./native/bundled-app")>()),
  isBundledApp: () => bundled.value,
}));

const forgetBiometricOnSignOut = vi.fn(async (_deps: unknown) => undefined);
const biometricDeps = vi.hoisted(() => ({ value: null as object | null }));
vi.mock("./native/biometric-login-client", () => ({
  getBiometricLoginDeps: async () => biometricDeps.value,
}));
vi.mock("./native/biometric-login", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./native/biometric-login")>()),
  forgetBiometricOnSignOut: (deps: unknown) => forgetBiometricOnSignOut(deps as never),
}));

afterEach(() => {
  forgetBiometricOnSignOut.mockClear();
  biometricDeps.value = null;
  vi.unstubAllGlobals();
  restartAppAt.mockClear();
  bundled.value = false;
});

function stubServerOk() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 200 }))
  );
}

describe("signOutAndReload", () => {
  it("goes to the login screen even when the sign-out request fails (server off)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Load failed");
      })
    );
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(restartAppAt).toHaveBeenCalledTimes(1);
  });

  it("marks the sign-out so the login screen does not prompt Face ID right away", async () => {
    stubServerOk();
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(window.sessionStorage.getItem("seedbook.signed-out")).toBe("1");
  });

  it("starts the web app over at home, not the screen it signed out from", async () => {
    stubServerOk();
    window.history.replaceState(null, "", "/settings");
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(restartAppAt).toHaveBeenCalledWith("/home");
  });

  it("starts the bundled app over at its shell root", async () => {
    stubServerOk();
    bundled.value = true;
    window.history.replaceState(null, "", "/settings/login-methods");
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(restartAppAt).toHaveBeenCalledWith("/");
  });

  it("throws away this device's biometric login before the session ends (the server revoke needs it)", async () => {
    const order: string[] = [];
    biometricDeps.value = { native: true };
    forgetBiometricOnSignOut.mockImplementation(async () => {
      order.push("forget");
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("sign-out")) order.push("sign-out");
        return new Response("{}", { status: 200 });
      })
    );
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(forgetBiometricOnSignOut).toHaveBeenCalledWith(biometricDeps.value);
    expect(order.indexOf("forget")).toBeLessThan(order.indexOf("sign-out"));
  });

  it("does nothing about biometrics in the browser", async () => {
    stubServerOk();
    const { signOutAndReload } = await import("./sign-out");

    await signOutAndReload();

    expect(forgetBiometricOnSignOut).not.toHaveBeenCalled();
  });
});
