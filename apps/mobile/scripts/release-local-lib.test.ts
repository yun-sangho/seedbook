import { describe, expect, it } from "vitest";
import {
  isJdk21,
  jdk21Candidates,
  opItemsOf,
  opRunArgs,
  opVaultsOf,
  parseReleaseArgs,
  releaseProblems,
} from "./release-local-lib.ts";

describe("parseReleaseArgs", () => {
  it("uploads iOS by default", () => {
    expect(parseReleaseArgs("ios", [])).toEqual({
      platform: "ios",
      upload: true,
      skipServerCheck: false,
      buildNumber: null,
    });
  });

  it("skips the iOS upload with --no-upload (pnpm may pass a leading --)", () => {
    expect(parseReleaseArgs("ios", ["--", "--no-upload"]).upload).toBe(false);
  });

  it("never uploads Android (Play upload is off)", () => {
    expect(parseReleaseArgs("android", []).upload).toBe(false);
  });

  it("rejects --no-upload for Android", () => {
    expect(() => parseReleaseArgs("android", ["--no-upload"])).toThrow("--no-upload");
  });

  it("reads --skip-server-check and --build-number", () => {
    expect(
      parseReleaseArgs("android", ["--skip-server-check", "--build-number", "470"])
    ).toMatchObject({ skipServerCheck: true, buildNumber: "470" });
  });

  it("rejects a build number that is not a positive integer", () => {
    expect(() => parseReleaseArgs("ios", ["--build-number", "0"])).toThrow("--build-number");
    expect(() => parseReleaseArgs("ios", ["--build-number"])).toThrow("--build-number");
  });

  it("rejects unknown arguments", () => {
    expect(() => parseReleaseArgs("ios", ["--upload=false"])).toThrow("--upload=false");
  });
});

describe("opItemsOf", () => {
  it("collects each vault/item once and ignores comments", () => {
    const envFile = [
      "# op://commented/item/field",
      'ASC_KEY_ID="op://vault-a/item-1/Apple/Key ID"',
      "ASC_KEY_CONTENT=op://vault-a/item-1/AuthKey.p8",
      "KEYSTORE=op://vault-a/seedbook-android-upload-key/keystore_base64",
      "OTHER=op://vault-b/item-2/field",
    ].join("\n");
    expect(opItemsOf(envFile)).toEqual([
      { vault: "vault-a", item: "item-1" },
      { vault: "vault-a", item: "seedbook-android-upload-key" },
      { vault: "vault-b", item: "item-2" },
    ]);
    expect(opVaultsOf(envFile)).toEqual(["vault-a", "vault-b"]);
  });
});

describe("releaseProblems", () => {
  const ok = { dirty: false, onMain: true, serverFirst: true };

  it("passes a clean main commit the server already runs", () => {
    expect(releaseProblems(ok)).toEqual([]);
  });

  it("reports uncommitted changes", () => {
    expect(releaseProblems({ ...ok, dirty: true })).toEqual([
      expect.stringContaining("커밋하지 않은 변경"),
    ]);
  });

  it("reports a commit that is not on origin/main, or could not be checked", () => {
    expect(releaseProblems({ ...ok, onMain: false })).toEqual([
      expect.stringContaining("origin/main 에 없다"),
    ]);
    expect(releaseProblems({ ...ok, onMain: null })).toEqual([
      expect.stringContaining("확인하지 못했다"),
    ]);
  });

  it("reports a server that does not run the commit yet (server first)", () => {
    expect(releaseProblems({ ...ok, serverFirst: false })).toEqual([
      expect.stringContaining("서버 먼저"),
    ]);
  });
});

describe("opRunArgs", () => {
  it("runs iOS beta_local under op run with the iOS reference file", () => {
    expect(opRunArgs({ platform: "ios", upload: true })).toEqual([
      "run",
      "--env-file=fastlane/release.op.env",
      "--",
      "bundle",
      "exec",
      "fastlane",
      "ios",
      "beta_local",
    ]);
  });

  it("passes upload:false to the iOS lane when not uploading", () => {
    expect(opRunArgs({ platform: "ios", upload: false }).at(-1)).toBe("upload:false");
  });

  it("runs Android release_local under op run with the Android reference file", () => {
    expect(opRunArgs({ platform: "android", upload: false })).toEqual([
      "run",
      "--env-file=fastlane/android-release.op.env",
      "--",
      "bundle",
      "exec",
      "fastlane",
      "android",
      "release_local",
    ]);
  });
});

describe("JDK 21", () => {
  it("tries JAVA_HOME first, then Homebrew openjdk@21", () => {
    expect(jdk21Candidates({ JAVA_HOME: "/jdk" })[0]).toBe("/jdk");
    expect(jdk21Candidates({})[0]).toContain("openjdk@21");
  });

  it("recognizes a JDK 21 version line only", () => {
    expect(isJdk21('openjdk version "21.0.13" 2025-10-21')).toBe(true);
    expect(isJdk21('openjdk version "25.0.4" 2026-07-21')).toBe(false);
    expect(isJdk21('openjdk version "210.0.1"')).toBe(false);
  });
});
