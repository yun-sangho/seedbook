import { describe, expect, it } from "vitest";
import {
  bundleOpRunArgs,
  parseBundleArgs,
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

  it("stops a bundle whose SCHEMA_VERSION is above a supported store build it can reach", () => {
    const build = { platform: "ios" as const, version: "1.0.0", build: 6, schemaVersion: 9 };
    expect(
      publishProblems({
        ...ok,
        appVersion: "1.1.0",
        minNative: "1.0.0",
        schemaVersion: 10,
        supportedBuilds: [build],
      })
    ).toEqual([expect.stringContaining("ios 1.0.0(6)")]);
  });

  it("allows a higher SCHEMA_VERSION when minNative skips the older store build", () => {
    const build = { platform: "ios" as const, version: "1.0.0", build: 6, schemaVersion: 9 };
    expect(
      publishProblems({ ...ok, appVersion: "1.1.0", schemaVersion: 10, supportedBuilds: [build] })
    ).toEqual([]);
  });

  it("allows a bundle that keeps the store build's SCHEMA_VERSION", () => {
    const build = { platform: "ios" as const, version: "1.0.0", build: 6, schemaVersion: 9 };
    expect(
      publishProblems({ ...ok, appVersion: "1.0.0", schemaVersion: 9, supportedBuilds: [build] })
    ).toEqual([]);
  });

  it("lists every problem at once", () => {
    expect(publishProblems({ ...ok, dirty: true, onMain: false, serverFirst: false })).toHaveLength(
      3
    );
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
