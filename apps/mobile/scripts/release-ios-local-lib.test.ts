import { describe, expect, it } from "vitest";
import { opRunArgs, opVaultsOf, parseReleaseArgs } from "./release-ios-local-lib.ts";

describe("parseReleaseArgs", () => {
  it("uploads by default", () => {
    expect(parseReleaseArgs([])).toEqual({ upload: true });
  });

  it("skips the upload with --no-upload (pnpm may pass a leading --)", () => {
    expect(parseReleaseArgs(["--", "--no-upload"])).toEqual({ upload: false });
  });

  it("rejects unknown arguments", () => {
    expect(() => parseReleaseArgs(["--upload=false"])).toThrow("--upload=false");
  });
});

describe("opVaultsOf", () => {
  it("collects each vault once and ignores comments", () => {
    const envFile = [
      "# op://commented/item/field",
      'ASC_KEY_ID="op://vault-a/item/Apple/Key ID"',
      "ASC_KEY_CONTENT=op://vault-a/item/AuthKey.p8",
      "OTHER=op://vault-b/item/field",
    ].join("\n");
    expect(opVaultsOf(envFile)).toEqual(["vault-a", "vault-b"]);
  });
});

describe("opRunArgs", () => {
  it("runs beta_local under op run with the reference file", () => {
    expect(opRunArgs({ upload: true })).toEqual([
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

  it("passes upload:false to the lane when not uploading", () => {
    expect(opRunArgs({ upload: false }).at(-1)).toBe("upload:false");
  });
});
