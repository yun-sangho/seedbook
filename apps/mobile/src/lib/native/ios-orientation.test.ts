import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * iOS 앱은 iPhone 전용(`TARGETED_DEVICE_FAMILY = 1`)이지만 iPad 에서도 iPhone 호환 모드로 돈다 (App Store 심사도
 * iPad 에서 돌려 본다). iPhone 은 세로만, iPad 는 모든 방향을 지원해야 한다 — iPad 를 가로로 두면 시스템이 앱에
 * 가로로 돌라고 하는데, 세로만 지원하면 화면 전체가 90도 누운 채 창에 뜬다 (iPadOS 26·27 창 모드, 2026-12-01).
 * `~ipad` 키는 iPhone 전용 앱이 iPad 에서 돌 때도 읽힌다 (시뮬레이터 iPadOS 27.2 로 확인).
 */
const ROOT = resolve(__dirname, "../../..");
const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");

/** plist 의 `<key>{key}</key>` 바로 뒤 `<array>` 의 문자열들. 키가 없으면 null. */
function plistStringArray(plist: string, key: string): string[] | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = plist.match(new RegExp(`<key>${escaped}</key>\\s*<array>([\\s\\S]*?)</array>`));
  if (!match?.[1]) return null;
  return [...match[1].matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1] ?? "");
}

const ALL_ORIENTATIONS = [
  "UIInterfaceOrientationPortrait",
  "UIInterfaceOrientationPortraitUpsideDown",
  "UIInterfaceOrientationLandscapeLeft",
  "UIInterfaceOrientationLandscapeRight",
];

describe.each(["ios/App/App/Info.plist", "ios/App/App/Info-Dev.plist"])(
  "%s orientations",
  (path) => {
    const plist = read(path);

    it("keeps the iPhone portrait-only", () => {
      expect(plistStringArray(plist, "UISupportedInterfaceOrientations")).toEqual([
        "UIInterfaceOrientationPortrait",
      ]);
    });

    it("lets the app turn with the iPad so it is not drawn sideways in a landscape iPad", () => {
      expect(plistStringArray(plist, "UISupportedInterfaceOrientations~ipad")).toEqual(
        ALL_ORIENTATIONS
      );
    });
  }
);
