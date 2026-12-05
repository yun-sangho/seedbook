import { describe, expect, it } from "vitest";
import {
  bundleOpRunArgs,
  parseBundleArgs,
  parseOldAppReads,
  publishProblems,
  releaseBuildEnv,
} from "./bundle-local-lib.ts";

describe("parseBundleArgs", () => {
  it("reads publish with its options (pnpm may pass a leading --)", () => {
    expect(parseBundleArgs(["--", "publish", "--dry-run", "--min-native", "1.0.0"])).toEqual({
      command: "publish",
      dryRun: true,
      minNative: "1.0.0",
    });
  });

  it("publishes for real unless --dry-run is given", () => {
    expect(parseBundleArgs(["publish"])).toEqual({
      command: "publish",
      dryRun: false,
      minNative: null,
    });
  });

  it("reads promote with a bundle id and a rollout percent", () => {
    expect(parseBundleArgs(["promote", "0123456789ab-17", "--rollout", "20"])).toEqual({
      command: "promote",
      id: "0123456789ab-17",
      rolloutPercent: 20,
    });
  });

  it("refuses promote without --rollout (no silent 100%)", () => {
    expect(() => parseBundleArgs(["promote", "0123456789ab-17"])).toThrow("--rollout");
  });

  it("refuses a rollout outside 0..100", () => {
    expect(() => parseBundleArgs(["promote", "x-1", "--rollout", "120"])).toThrow("120");
  });

  it("reads halt with a reason", () => {
    expect(parseBundleArgs(["halt", "x-1", "--reason", "롤백 많음"])).toEqual({
      command: "halt",
      id: "x-1",
      reason: "롤백 많음",
    });
  });

  it("refuses halt without a reason", () => {
    expect(() => parseBundleArgs(["halt", "x-1"])).toThrow("--reason");
  });

  it("reads list", () => {
    expect(parseBundleArgs(["list"])).toEqual({ command: "list" });
  });

  it.each([[[]], [["deploy"]], [["promote"]], [["publish", "--upload"]], [["list", "extra"]]])(
    "refuses a wrong command line %j",
    (argv) => {
      expect(() => parseBundleArgs(argv)).toThrow();
    }
  );
});

describe("publishProblems", () => {
  const ok = {
    dirty: false,
    onMain: true,
    appVersion: "1.2.0",
    minNative: null,
    serverFirst: true,
    schemaVersion: 9,
    minSchema: 9,
    oldAppUnreadable: {},
    supportedBuilds: [],
  };

  it("finds nothing when the checkout is clean, on main, versions fit and the server is deployed", () => {
    expect(publishProblems(ok)).toEqual([]);
  });

  it("stops uncommitted changes (the bundle's commit would not describe it)", () => {
    expect(publishProblems({ ...ok, dirty: true })).toEqual([expect.stringContaining("커밋")]);
  });

  it("stops a HEAD that is not on origin/main", () => {
    expect(publishProblems({ ...ok, onMain: false })).toEqual([
      expect.stringContaining("origin/main"),
    ]);
  });

  it("stops when it could not tell whether HEAD is on origin/main", () => {
    expect(publishProblems({ ...ok, onMain: null })).toHaveLength(1);
  });

  it("stops an app version that is not major.minor.patch", () => {
    expect(publishProblems({ ...ok, appVersion: "1.2" })).toEqual([expect.stringContaining("1.2")]);
  });

  it("stops a minNative that is not major.minor.patch", () => {
    expect(publishProblems({ ...ok, minNative: "1.x" })).toEqual([expect.stringContaining("1.x")]);
  });

  it("stops a minNative above the app version (no binary could take the bundle)", () => {
    expect(publishProblems({ ...ok, minNative: "1.10.0" })).toEqual([
      expect.stringContaining("1.10.0"),
    ]);
  });

  it("allows a minNative below the app version", () => {
    expect(publishProblems({ ...ok, minNative: "1.1.9" })).toEqual([]);
  });

  it("stops when the production server does not have this commit yet", () => {
    expect(publishProblems({ ...ok, serverFirst: false })).toEqual([
      expect.stringContaining("서버"),
    ]);
  });

  const build = { platform: "ios" as const, version: "1.0.0", build: 6, schemaVersion: 9 };
  /** 1.0.0 바이너리도 받는 다음 번들 (앱 1.1.0, minNative 1.0.0). */
  const toOldBinary = { ...ok, appVersion: "1.1.0", minNative: "1.0.0", supportedBuilds: [build] };

  it("allows a bundle that only extends the schema (MIN_SCHEMA same) when the old build reads its rows", () => {
    expect(
      publishProblems({ ...toOldBinary, schemaVersion: 10, oldAppUnreadable: { 9: [] } })
    ).toEqual([]);
  });

  it("stops an extension the old build cannot read (relaxed validation)", () => {
    expect(
      publishProblems({
        ...toOldBinary,
        schemaVersion: 10,
        oldAppUnreadable: { 9: ["holding.quantity: min 완화 (0 → -1)"] },
      })
    ).toEqual([expect.stringMatching(/ios 1\.0\.0\(6\).*holding\.quantity: min 완화/)]);
  });

  it("stops when it could not check whether the old build reads the rows", () => {
    for (const oldAppUnreadable of [null, {}]) {
      expect(publishProblems({ ...toOldBinary, schemaVersion: 10, oldAppUnreadable })).toEqual([
        expect.stringContaining("확인하지 못했다"),
      ]);
    }
  });

  it("stops a breaking change (MIN_SCHEMA above the store build) that the old build would isolate", () => {
    expect(
      publishProblems({
        ...toOldBinary,
        schemaVersion: 10,
        minSchema: 10,
        oldAppUnreadable: { 9: [] },
      })
    ).toEqual([expect.stringMatching(/MIN_SCHEMA 10.*ios 1\.0\.0\(6\)/)]);
  });

  it("allows any schema when minNative skips the older store build", () => {
    expect(
      publishProblems({
        ...toOldBinary,
        minNative: null,
        schemaVersion: 10,
        minSchema: 10,
        oldAppUnreadable: null,
      })
    ).toEqual([]);
  });

  it("allows a bundle that keeps the store build's SCHEMA_VERSION without checking", () => {
    expect(
      publishProblems({
        ...ok,
        appVersion: "1.0.0",
        oldAppUnreadable: null,
        supportedBuilds: [build],
      })
    ).toEqual([]);
  });

  it("lists every problem at once", () => {
    expect(publishProblems({ ...ok, dirty: true, onMain: false, serverFirst: false })).toHaveLength(
      3
    );
  });
});

describe("parseOldAppReads", () => {
  it("reads the JSON on the last line after the pnpm banner", () => {
    const stdout =
      "> @seedbook/domain schema:old-app-reads\n> tsx …\n\n" + '{"9":["a.b: null 허용"]}\n';

    expect(parseOldAppReads(stdout)).toEqual({ 9: ["a.b: null 허용"] });
  });

  it.each([["not json"], ['{"9":"x"}'], ['{"v9":[]}'], ["[]"]])("returns null for %s", (stdout) => {
    expect(parseOldAppReads(stdout)).toBeNull();
  });
});

describe("bundleOpRunArgs", () => {
  it("gives publish the signing key and the admin token", () => {
    expect(
      bundleOpRunArgs({ command: "publish", dryRun: false }, ["publish", "--server", "s"])
    ).toEqual([
      "run",
      "--env-file=ota/signing.op.env",
      "--env-file=ota/admin.op.env",
      "--",
      "node",
      "../../scripts/app-bundle.mjs",
      "publish",
      "--server",
      "s",
    ]);
  });

  it("gives a dry-run publish only the signing key (nothing is uploaded)", () => {
    expect(bundleOpRunArgs({ command: "publish", dryRun: true }, ["publish"])).toEqual([
      "run",
      "--env-file=ota/signing.op.env",
      "--",
      "node",
      "../../scripts/app-bundle.mjs",
      "publish",
    ]);
  });

  it("gives list, promote and halt only the admin token", () => {
    expect(bundleOpRunArgs({ command: "list" }, ["list"])).toEqual([
      "run",
      "--env-file=ota/admin.op.env",
      "--",
      "node",
      "../../scripts/app-bundle.mjs",
      "list",
    ]);
  });
});

describe("releaseBuildEnv", () => {
  it("builds with the commit and the production API, without dev-only values", () => {
    const env = releaseBuildEnv(
      {
        PATH: "/bin",
        CAP_SERVER_URL: "http://lan",
        SEEDBOOK_DEV_APP: "1",
        SEEDBOOK_OTA_CHANNEL: "beta",
      },
      { sha: "abc", apiBaseUrl: "https://example.test" }
    );
    expect(env).toEqual({
      PATH: "/bin",
      SEEDBOOK_APP_BUILD: "abc",
      SEEDBOOK_API_BASE_URL: "https://example.test",
    });
  });
});
