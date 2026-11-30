import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "./catalog";
import { createScreenResolver } from "./screens";

/** 레포의 실제 앱 코드로 본다 — 화면 구조가 바뀌어도 이 문구들이 제 화면을 찾는지. */
const resolver = createScreenResolver(REPO_ROOT);

function ids(file: string, line: number) {
  return resolver
    .pagesFor(file, line)
    .map((page) => page.id)
    .sort();
}

function lineOf(file: string, needle: string): number {
  const lines = fs.readFileSync(`${REPO_ROOT}/${file}`, "utf8").split("\n");
  const index = lines.findIndex((line) => line.includes(needle));
  if (index === -1) throw new Error(`${file} 에 ${needle} 가 없다`);
  return index + 1;
}

const MENU = "apps/mobile/src/app/settings/_components/settings-menu-mobile.tsx";
const BACKUP = "apps/mobile/src/app/settings/_components/data-backup-mobile.tsx";
const ACTIVITIES = "apps/mobile/src/app/_stack/activities.tsx";
const SCREENS = "apps/mobile/src/app/_stack/screens.tsx";
const VERSION = "apps/mobile/src/app/settings/_components/app-version-item.tsx";

describe("screen resolver (repo app code)", () => {
  it("finds the settings tab for the settings menu", () => {
    expect(ids(MENU, lineOf(MENU, "m.settings_menu_backup_title()"))).toEqual(["Tabs:settings"]);
  });

  it("follows imports through a shared item to the tab (app version row → settings menu)", () => {
    expect(ids(VERSION, lineOf(VERSION, "m.settings_version_title("))).toEqual(["Tabs:settings"]);
  });

  it("finds a detail screen with its route and title", () => {
    const pages = resolver.pagesFor(BACKUP, lineOf(BACKUP, "m.settings_backup_export_title()"));
    expect(pages).toEqual([
      { id: "DataBackup", path: "/settings/data", title: expect.any(String) },
    ]);
  });

  it("finds the activity for a title set in activities.tsx", () => {
    expect(ids(ACTIVITIES, lineOf(ACTIVITIES, "title={m.settings_menu_backup_title()}"))).toEqual([
      "DataBackup",
    ]);
  });

  it("resolves a route kept in a constant", () => {
    const pages = resolver.pagesFor(
      ACTIVITIES,
      lineOf(ACTIVITIES, "title={m.settings_notifications_title()}")
    );
    expect(pages.map((p) => p.path)).toEqual(["/settings/notifications"]);
  });

  it("calls the tab bar label every tab", () => {
    expect(ids(SCREENS, lineOf(SCREENS, "m.settings_tab_label()"))).toEqual(["Tabs"]);
  });

  it("labels the tab with its tab bar label", () => {
    const [page] = resolver.pagesFor(MENU, lineOf(MENU, "m.settings_menu_backup_title()"));
    expect(page?.path).toBe("/settings");
    expect(page?.title).toMatch(/탭$/);
  });

  it("names the app gates for screens drawn outside the stack (update, login)", () => {
    const update = "apps/mobile/src/components/update-gate.tsx";
    const login = "apps/mobile/src/lib/login-flow.ts";
    expect(ids(update, lineOf(update, "m.error_update_required_title()"))).toEqual(["AppGate"]);
    expect(ids(login, lineOf(login, "m.error_login_cancelled()"))).toEqual(["AppGate"]);
  });

  it('follows a lazy import (`import("./x")`) to the screen that draws it (3D garden → home tab)', () => {
    const impl = "apps/mobile/src/features/garden/components/garden-canvas-impl.tsx";
    expect(ids(impl, lineOf(impl, "m.home_garden_webgl_unavailable()"))).toContain("Tabs:home");
  });

  it("names code outside the app by where it runs", () => {
    expect(ids("packages/domain/src/notifications.ts", 1)).toEqual(["shared"]);
    expect(ids("apps/web/server/x.ts", 1)).toEqual(["server"]);
    expect(ids("apps/web/app/(site)/page.tsx", 1)).toEqual(["site"]);
  });

  it("names the landing buttons, manifest and root metadata as the site", () => {
    expect(ids("apps/web/components/landing-cta.tsx", 1)).toEqual(["site"]);
    expect(ids("apps/web/app/manifest.ts", 1)).toEqual(["site"]);
    expect(ids("apps/web/app/layout.tsx", 1)).toEqual(["site"]);
  });
});

describe("every catalog usage in the repo", () => {
  it("resolves to at least one screen", async () => {
    const fs = await import("node:fs");
    const { join, relative } = await import("node:path");
    const { SCAN_ROOTS } = await import("./hardcoded-copy");
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : walk(path);
        return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$|\.generated\.ts$/.test(entry.name)
          ? [path]
          : [];
      });
    const { readCatalogs } = await import("./catalog");
    const keys = new Set(Object.keys(readCatalogs().ko ?? {}));
    const missing: string[] = [];
    for (const path of SCAN_ROOTS.flatMap((root) => walk(join(REPO_ROOT, root)))) {
      const file = relative(REPO_ROOT, path);
      fs.readFileSync(path, "utf8")
        .split("\n")
        .forEach((line, i) => {
          const used = [...line.matchAll(/\bm\.([a-z][a-z0-9_]*)\b/g)].some(([, key]) =>
            keys.has(key ?? "")
          );
          if (used && resolver.pagesFor(file, i + 1).length === 0) {
            missing.push(`${file}:${i + 1}`);
          }
        });
    }
    expect(missing).toEqual([]);
  });
});
