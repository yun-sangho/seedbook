import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { compareAppVersions } from "@seedbook/domain/app-version";
import { unreadableByOldApp } from "@seedbook/domain/compat";
import { RECORDS } from "@seedbook/domain/records";
import { createSnapshot, type SchemaSnapshot } from "@seedbook/domain/snapshot";
import { SUPPORTED_BUILDS } from "@seedbook/domain/supported-builds";
import { MIN_SCHEMA, SCHEMA_VERSION } from "@seedbook/domain/version";
import { APP_CONFIG } from "@server/lib/app-config";
import { describe, expect, it } from "vitest";
import { schemaProblems } from "../../../mobile/scripts/bundle-local-lib";

/**
 * 아직 기기에 남은 스토어 빌드(`packages/domain/src/supported-builds.ts`)를 서버·OTA 가 막지 않는지.
 * 빌드를 목록에서 빼는 것은 그 빌드를 막는 결정이다 — 이 테스트를 고치지 말고 목록을 고친다.
 */

const REPO_ROOT = resolve(import.meta.dirname, "../../../..");
const label = (build: (typeof SUPPORTED_BUILDS)[number]) =>
  `${build.platform} ${build.version}(${build.build})`;

describe("supported store builds", () => {
  it("lists at least one build, each with a valid version and schema", () => {
    expect(SUPPORTED_BUILDS.length).toBeGreaterThan(0);
    for (const build of SUPPORTED_BUILDS) {
      expect(compareAppVersions(build.version, build.version), label(build)).toBe(0);
      expect(build.commit, label(build)).toMatch(/^[0-9a-f]{7,40}$/);
      expect(Number.isInteger(build.schemaVersion), label(build)).toBe(true);
    }
  });

  it("keeps sync MIN_SCHEMA at or below every supported build's schema (else its sync stops with 426)", () => {
    for (const build of SUPPORTED_BUILDS) {
      expect(MIN_SCHEMA, label(build)).toBeLessThanOrEqual(build.schemaVersion);
    }
  });

  it("serves a schema at least as new as every supported build's (else its sync waits on 409)", () => {
    for (const build of SUPPORTED_BUILDS) {
      expect(build.schemaVersion, label(build)).toBeLessThanOrEqual(SCHEMA_VERSION);
    }
  });

  it("keeps the released schema snapshot of every supported build (the old-app replay test runs it)", () => {
    for (const build of SUPPORTED_BUILDS) {
      const snapshot = resolve(
        REPO_ROOT,
        `packages/domain/schema-snapshots/v${build.schemaVersion}.json`
      );
      expect(existsSync(snapshot), label(build)).toBe(true);
    }
  });

  it("does not raise minSupportedVersion above a supported build (builds without a store button would be stuck)", () => {
    for (const build of SUPPORTED_BUILDS) {
      expect(
        compareAppVersions(APP_CONFIG.minSupportedVersion, build.version),
        `${label(build)} storeUpdateButton=${build.storeUpdateButton}`
      ).toBeLessThanOrEqual(0);
    }
  });

  it("announces a latestVersion no lower than minSupportedVersion or any supported build", () => {
    expect(
      compareAppVersions(APP_CONFIG.latestVersion, APP_CONFIG.minSupportedVersion)
    ).toBeGreaterThanOrEqual(0);
    for (const build of SUPPORTED_BUILDS) {
      expect(
        compareAppVersions(APP_CONFIG.latestVersion, build.version),
        label(build)
      ).toBeGreaterThanOrEqual(0);
    }
  });
});

/** `schema:old-app-reads` 와 같은 값 — 지원 빌드 스키마마다 그 앱이 이 커밋이 쓴 기기 행을 읽지 못하게 하는 변경. */
function oldAppUnreadable(): Record<number, string[]> {
  const current = createSnapshot(RECORDS, { schemaVersion: SCHEMA_VERSION, minSchema: MIN_SCHEMA });
  const result: Record<number, string[]> = {};
  for (const build of SUPPORTED_BUILDS) {
    const old = JSON.parse(
      readFileSync(
        resolve(REPO_ROOT, `packages/domain/schema-snapshots/v${build.schemaVersion}.json`),
        "utf8"
      )
    ) as SchemaSnapshot;
    result[build.schemaVersion] = unreadableByOldApp(old, current).map((c) => c.path);
  }
  return result;
}

describe("OTA bundle from this commit", () => {
  it("does not send a higher SCHEMA_VERSION to a supported build by default (minNative = app version)", () => {
    const appVersion = JSON.parse(
      readFileSync(resolve(REPO_ROOT, "apps/mobile/package.json"), "utf8")
    ).version as string;
    expect(
      schemaProblems({
        dirty: false,
        onMain: true,
        appVersion,
        minNative: null,
        serverFirst: true,
        schemaVersion: SCHEMA_VERSION,
        minSchema: MIN_SCHEMA,
        oldAppUnreadable: oldAppUnreadable(),
        supportedBuilds: SUPPORTED_BUILDS,
      })
    ).toEqual([]);
  });
});
