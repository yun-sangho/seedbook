import { describe, expect, it } from "vitest";
import {
  APP_LINK_STORAGE_KEY,
  type AppLink,
  appLinkUrl,
  createAppLinkGate,
  parseAppLink,
} from "./app-link";

const INBOX_FILE =
  "file:///private/var/mobile/Containers/Data/Application/X/tmp/ing.boogie.seedbook-Inbox/backup.seedbook";

describe("parseAppLink", () => {
  it.each([
    ["seedbook://home", "/home"],
    ["seedbook://accounts/a1", "/accounts/a1"],
    ["seedbook:///accounts/a1", "/accounts/a1"],
    ["seedbook://rebalancing/sessions/s1/trades/t1", "/rebalancing/sessions/s1/trades/t1"],
    ["seedbook://settings/notifications/drift", "/settings/notifications/drift"],
    ["seedbook://settings/terms/2026-11-01", "/settings/terms/2026-11-01"],
  ])("opens the app screen of %s", (url, path) => {
    expect(parseAppLink(url)).toEqual({ type: "path", path });
  });

  it("takes the dev app scheme too (Seedbook Dev registers seedbook-dev)", () => {
    expect(parseAppLink("seedbook-dev://portfolios/p1")).toEqual({
      type: "path",
      path: "/portfolios/p1",
    });
  });

  it("drops a trailing slash, the query and the hash", () => {
    expect(parseAppLink("seedbook://accounts/a1/?x=1#top")).toEqual({
      type: "path",
      path: "/accounts/a1",
    });
  });

  it("opens home for the bare scheme", () => {
    expect(parseAppLink("seedbook://")).toEqual({ type: "path", path: "/home" });
  });

  it("ignores paths that are not app screens", () => {
    expect(parseAppLink("seedbook://foo")).toBeNull();
    expect(parseAppLink("seedbook://accounts/a1/extra/deep")).toBeNull();
    expect(parseAppLink("seedbook://assets/investments")).toBeNull();
    expect(parseAppLink("seedbook://settings/unknown")).toBeNull();
  });

  it("does not open account deletion from a link", () => {
    expect(parseAppLink("seedbook://settings/delete-account")).toBeNull();
  });

  it("ignores ids with characters an app id never has", () => {
    expect(parseAppLink("seedbook://accounts/..")).toBeNull();
    expect(parseAppLink("seedbook://accounts/%2e%2e")).toBeNull();
    expect(parseAppLink("seedbook://accounts/a%2Fb")).toBeNull();
    expect(parseAppLink("seedbook://accounts/<x>")).toBeNull();
  });

  it("ignores other schemes and web addresses", () => {
    expect(parseAppLink("https://seedbook.boogie.ing/accounts/a1")).toBeNull();
    expect(parseAppLink("kakao1234://oauth?code=x")).toBeNull();
    expect(parseAppLink("seedbookx://home")).toBeNull();
    expect(parseAppLink("javascript:alert(1)")).toBeNull();
  });

  it("hands backup files opened from another app to the backup screen", () => {
    expect(parseAppLink(INBOX_FILE)).toEqual({ type: "backup-file", url: INBOX_FILE });
    expect(parseAppLink("content://com.android.providers.downloads.documents/document/42")).toEqual(
      {
        type: "backup-file",
        url: "content://com.android.providers.downloads.documents/document/42",
      }
    );
  });

  it("ignores files that are not backup files", () => {
    expect(parseAppLink("file:///Documents/Inbox/backup.json")).toBeNull();
  });
});

describe("appLinkUrl", () => {
  it("writes an app path as a link of the given scheme", () => {
    expect(appLinkUrl("/accounts/a1", "seedbook-dev")).toBe("seedbook-dev://accounts/a1");
  });

  it("round-trips through parseAppLink", () => {
    expect(parseAppLink(appLinkUrl("/rebalancing/sessions/s1", "seedbook"))).toEqual({
      type: "path",
      path: "/rebalancing/sessions/s1",
    });
  });
});

describe("createAppLinkGate", () => {
  const home: AppLink = { type: "path", path: "/home" };
  const account: AppLink = { type: "path", path: "/accounts/a1" };

  it("holds a link that comes while closed (signed out or locked) until it opens", () => {
    const gate = createAppLinkGate();
    const opened: AppLink[] = [];
    gate.receive(account);

    expect(opened).toEqual([]);

    gate.open((link) => opened.push(link));
    expect(opened).toEqual([account]);
  });

  it("delivers right away while open", () => {
    const gate = createAppLinkGate();
    const opened: AppLink[] = [];
    gate.open((link) => opened.push(link));

    gate.receive(account);

    expect(opened).toEqual([account]);
  });

  it("waits again after it closes (the app locked again)", () => {
    const gate = createAppLinkGate();
    const opened: AppLink[] = [];
    gate.open((link) => opened.push(link));
    gate.close();

    gate.receive(account);
    expect(opened).toEqual([]);

    gate.open((link) => opened.push(link));
    expect(opened).toEqual([account]);
  });

  it("keeps only the latest link while closed", () => {
    const gate = createAppLinkGate();
    const opened: AppLink[] = [];
    gate.receive(home);
    gate.receive(account);

    gate.open((link) => opened.push(link));

    expect(opened).toEqual([account]);
  });

  it("delivers a link once, not again on the next open", () => {
    const gate = createAppLinkGate();
    const opened: AppLink[] = [];
    gate.receive(account);
    gate.open((link) => opened.push(link));
    gate.close();

    gate.open((link) => opened.push(link));

    expect(opened).toEqual([account]);
  });
});

describe("createAppLinkGate with a page store (sign-in and reloadApp draw the page again)", () => {
  const account: AppLink = { type: "path", path: "/accounts/a1" };

  function memoryStorage() {
    const values = new Map<string, string>();
    return {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    };
  }

  it("keeps a waiting link for the next page", () => {
    const storage = memoryStorage();
    createAppLinkGate(storage).receive(account);

    const opened: AppLink[] = [];
    createAppLinkGate(storage).open((link) => opened.push(link));

    expect(opened).toEqual([account]);
  });

  it("forgets a link once it is opened", () => {
    const storage = memoryStorage();
    const first = createAppLinkGate(storage);
    first.receive(account);
    first.open(() => {});

    const opened: AppLink[] = [];
    createAppLinkGate(storage).open((link) => opened.push(link));

    expect(opened).toEqual([]);
  });

  it("does not open a stored value that is not a link the app would open", () => {
    const storage = memoryStorage();
    storage.setItem(
      APP_LINK_STORAGE_KEY,
      JSON.stringify({ type: "path", path: "/settings/delete-account" })
    );
    storage.setItem("other", "x");

    const opened: AppLink[] = [];
    createAppLinkGate(storage).open((link) => opened.push(link));

    expect(opened).toEqual([]);
  });

  it("ignores a broken stored value", () => {
    const storage = memoryStorage();
    storage.setItem(APP_LINK_STORAGE_KEY, "{");

    const opened: AppLink[] = [];
    createAppLinkGate(storage).open((link) => opened.push(link));

    expect(opened).toEqual([]);
  });
});
