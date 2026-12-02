import { appLinkGate } from "@mobile/lib/app-link";
import { setAppCovered } from "@mobile/lib/native/app-lock-state";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppLinkRunner } from "./app-link-runner";

const opened = vi.hoisted(() => [] as string[]);
vi.mock("@mobile/app/_stack/stack-control", () => ({
  whenStackReady: (run: () => void) => run(),
  openAppPath: (path: string) => {
    opened.push(path);
    return true;
  },
  openScreen: (_tab: string, name: string) => opened.push(name),
  topScreenName: () => "Tabs",
}));

describe("AppLinkRunner", () => {
  beforeEach(() => {
    opened.length = 0;
    setAppCovered(true);
  });
  afterEach(() => {
    setAppCovered(true);
  });

  it("opens a link that came before sign-in once it is drawn and the app is not locked", () => {
    appLinkGate.receive({ type: "path", path: "/accounts/a1" });
    setAppCovered(false);
    expect(opened).toEqual([]);

    render(<AppLinkRunner />);

    expect(opened).toEqual(["/accounts/a1"]);
  });

  it("waits while the app lock covers the app and opens after unlock", () => {
    render(<AppLinkRunner />);

    act(() => appLinkGate.receive({ type: "path", path: "/portfolios/p1" }));
    expect(opened).toEqual([]);

    act(() => setAppCovered(false));
    expect(opened).toEqual(["/portfolios/p1"]);
  });

  it("waits again when the app locks on return", () => {
    setAppCovered(false);
    render(<AppLinkRunner />);
    act(() => setAppCovered(true));

    act(() => appLinkGate.receive({ type: "path", path: "/rebalancing" }));
    expect(opened).toEqual([]);

    act(() => setAppCovered(false));
    expect(opened).toEqual(["/rebalancing"]);
  });

  it("stops opening links after sign-out (unmounted)", () => {
    setAppCovered(false);
    const { unmount } = render(<AppLinkRunner />);
    unmount();

    appLinkGate.receive({ type: "path", path: "/home" });

    expect(opened).toEqual([]);
    // 다음 테스트에 남기지 않는다.
    appLinkGate.open(() => {});
    appLinkGate.close();
  });

  it("opens the backup screen for a backup file", () => {
    setAppCovered(false);
    render(<AppLinkRunner />);

    act(() => appLinkGate.receive({ type: "backup-file", url: "content://x/1" }));

    expect(opened).toEqual(["DataBackup"]);
  });
});
