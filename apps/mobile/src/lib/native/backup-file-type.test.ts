import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { BACKUP_FILE_EXTENSION, BACKUP_FILE_MIME } from "@seedbook/domain/backup-file";
import { describe, expect, it } from "vitest";
import { isBackupFileUrl } from "./backup-file-io";

/**
 * 백업 파일 `.seedbook` 을 파일 앱·메시지·메일에서 누르면 씨드북이 열린다 — 출시 앱과 Seedbook Dev 모두
 * (`Info.plist`·`Info-Dev.plist`, Android 는 같은 manifest). 형식 이름·확장자·MIME 은 `@seedbook/domain/backup-file`.
 */
const ROOT = resolve(__dirname, "../../..");
const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");
const UTI = "ing.boogie.seedbook.backup";
const EXTENSION = BACKUP_FILE_EXTENSION.slice(1);

describe.each(["ios/App/App/Info.plist", "ios/App/App/Info-Dev.plist"])("%s", (path) => {
  const plist = read(path);
  const section = (key: string) =>
    plist.match(new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)\\n\\t</array>`))?.[1] ?? "";

  it("declares the .seedbook type with its extension and MIME", () => {
    const declared = section("UTExportedTypeDeclarations");
    expect(declared).toContain(`<string>${UTI}</string>`);
    expect(declared).toContain(`<string>${EXTENSION}</string>`);
    expect(declared).toContain(`<string>${BACKUP_FILE_MIME}</string>`);
    expect(declared).toContain("<string>public.data</string>");
  });

  it("opens .seedbook files as their owner, in place so a tap in the Files app opens the app", () => {
    const documents = section("CFBundleDocumentTypes");
    expect(documents).toContain(`<string>${UTI}</string>`);
    expect(documents).toContain("<string>Owner</string>");
    expect(plist).toMatch(/<key>LSSupportsOpeningDocumentsInPlace<\/key>\s*<true\/>/);
  });
});

describe("AndroidManifest.xml", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");

  it("opens .seedbook files from other apps", () => {
    expect(manifest).toContain(`android:mimeType="${BACKUP_FILE_MIME}"`);
    expect(manifest).toContain(`android:pathPattern=".*\\\\.${EXTENSION}"`);
  });
});

describe("isBackupFileUrl", () => {
  it("takes an iOS Inbox copy of a .seedbook file", () => {
    expect(
      isBackupFileUrl(
        "file:///private/var/mobile/Containers/Data/Application/X/tmp/ing.boogie.seedbook-Inbox/%EC%94%A8%EB%93%9C%EB%B6%81-%EB%B0%B1%EC%97%85-2026-12-02.seedbook"
      )
    ).toBe(true);
  });

  it("leaves the original of a file opened in place to the Inbox copy the app makes", () => {
    expect(
      isBackupFileUrl(
        "file:///private/var/mobile/Containers/Shared/AppGroup/X/File%20Provider%20Storage/backup.seedbook"
      )
    ).toBe(false);
  });

  it("takes an Android content address (the intent filter already chose it)", () => {
    expect(isBackupFileUrl("content://com.android.providers.downloads.documents/document/42")).toBe(
      true
    );
  });

  it("leaves other files and the Kakao login address alone", () => {
    expect(isBackupFileUrl("file:///Documents/Inbox/backup.json")).toBe(false);
    expect(isBackupFileUrl("kakao1234://oauth?code=x")).toBe(false);
    expect(isBackupFileUrl("https://seedbook.boogie.ing/home")).toBe(false);
  });
});
