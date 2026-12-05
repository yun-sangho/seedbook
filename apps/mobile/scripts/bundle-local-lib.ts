/**
 * `pnpm bundle:local` 의 순수 로직 (scripts/bundle-local.ts). 인자 읽기, publish 전 확인, `op run` 인자,
 * 번들 빌드 env. 업로드·운영자 API 는 `scripts/app-bundle.mjs` 가 한다.
 */

/** 1Password 참조 파일 (apps/mobile 기준). 서명 키와 운영자 토큰을 나눠 dry-run·조회가 필요한 것만 읽게 한다. */
export const OP_SIGNING_ENV_FILE = "ota/signing.op.env";
export const OP_ADMIN_ENV_FILE = "ota/admin.op.env";

/** 운영 OTA 스크립트 (apps/mobile 기준). */
export const APP_BUNDLE_SCRIPT = "../../scripts/app-bundle.mjs";

export type BundleArgs =
  | { command: "publish"; dryRun: boolean; minNative: string | null }
  | { command: "promote"; id: string; rolloutPercent: number }
  | { command: "halt"; id: string; reason: string }
  | { command: "list" };

export const USAGE = [
  "pnpm --filter @seedbook/mobile bundle:local publish [--dry-run] [--min-native <x.y.z>]",
  "pnpm --filter @seedbook/mobile bundle:local promote <번들 id> --rollout <0~100>",
  "pnpm --filter @seedbook/mobile bundle:local halt <번들 id> --reason <이유>",
  "pnpm --filter @seedbook/mobile bundle:local list",
].join("\n");

function usageError(message: string): Error {
  return new Error(`${message}\n\n${USAGE}`);
}

/** 이름 있는 옵션 `--name value` 와 위치 인자를 나눈다. `--dry-run` 만 값이 없다. */
function splitArgs(argv: readonly string[]) {
  const positionals: string[] = [];
  const options = new Map<string, string | true>();
  const rest = argv.filter((arg, index) => !(index === 0 && arg === "--"));
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i] as string;
    if (arg === "--dry-run") options.set(arg, true);
    else if (arg === "--min-native" || arg === "--rollout" || arg === "--reason") {
      const value = rest[i + 1];
      if (value === undefined || value.startsWith("--")) throw usageError(`${arg} 에 값이 없다`);
      options.set(arg, value);
      i++;
    } else if (arg.startsWith("--")) throw usageError(`모르는 인자 ${arg}`);
    else positionals.push(arg);
  }
  return { positionals, options };
}

function onlyOptions(options: Map<string, string | true>, allowed: readonly string[]) {
  for (const name of options.keys()) {
    if (!allowed.includes(name)) throw usageError(`이 명령에는 ${name} 를 쓸 수 없다`);
  }
}

/** 승격 비율 (0~100 정수). */
function parseRollout(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100)
    throw usageError(`--rollout 은 0~100 정수: ${value}`);
  return n;
}

export function parseBundleArgs(argv: readonly string[]): BundleArgs {
  const { positionals, options } = splitArgs(argv);
  const [command, id, ...extra] = positionals;
  if (command === "publish" || command === "list") {
    if (id !== undefined) throw usageError(`${command} 에는 위치 인자가 없다: ${id}`);
  } else if (extra.length > 0) throw usageError(`남는 인자: ${extra.join(" ")}`);

  switch (command) {
    case "publish": {
      onlyOptions(options, ["--dry-run", "--min-native"]);
      const minNative = options.get("--min-native");
      return {
        command,
        dryRun: options.get("--dry-run") === true,
        minNative: typeof minNative === "string" ? minNative : null,
      };
    }
    case "promote": {
      onlyOptions(options, ["--rollout"]);
      if (!id) throw usageError("promote <번들 id> — list 로 확인한다");
      const rollout = options.get("--rollout");
      // 비율을 빠뜨려 production 전체(100%)로 가는 일이 없게 꼭 받는다.
      if (typeof rollout !== "string") throw usageError("promote 는 --rollout <0~100> 이 필요하다");
      return { command, id, rolloutPercent: parseRollout(rollout) };
    }
    case "halt": {
      onlyOptions(options, ["--reason"]);
      if (!id) throw usageError("halt <번들 id> — list 로 확인한다");
      const reason = options.get("--reason");
      if (typeof reason !== "string" || !reason.trim())
        throw usageError("halt 는 --reason <이유> 가 필요하다");
      return { command, id, reason };
    }
    case "list":
      onlyOptions(options, []);
      return { command };
    default:
      throw usageError(command ? `모르는 명령 ${command}` : "명령이 없다");
  }
}

const APP_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** `major.minor.patch` 두 개를 비교 (a < b 면 음수). */
function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export type PublishState = {
  /** `git status --porcelain` 이 비어 있지 않음 */
  dirty: boolean;
  /** HEAD 가 origin/main 의 조상(또는 그 자체)인지. 확인하지 못했으면 null */
  onMain: boolean | null;
  /** apps/mobile/package.json version — 번들의 앱 버전 */
  appVersion: string;
  /** --min-native (없으면 앱 버전) */
  minNative: string | null;
  /** scripts/check-server-first.mjs 가 통과했는지 */
  serverFirst: boolean;
  /** 이 번들의 동기화 `SCHEMA_VERSION` (`packages/domain/src/version.ts`) */
  schemaVersion: number;
  /** 이 번들의 `MIN_SCHEMA` — 이 번들이 쓰는 기기 행의 버전 (`record-store.ts`) */
  minSchema: number;
  /**
   * 옛 스키마 버전 → 그 버전의 앱이 이 번들이 쓴 기기 행을 읽지 못하게 하는 정의 변경 (`pnpm --filter
   * @seedbook/domain schema:old-app-reads`, `unreadableByOldApp`). 확인하지 못했으면 null.
   */
  oldAppUnreadable: Readonly<Record<number, readonly string[]>> | null;
  /** 아직 기기에 남은 스토어 빌드 (`packages/domain/src/supported-builds.ts`) */
  supportedBuilds: readonly BundleTargetBuild[];
};

/** 번들을 받을 수 있는 스토어 빌드 (`SupportedBuild` 중 이 검사가 보는 칸). */
export type BundleTargetBuild = {
  platform: string;
  version: string;
  build: number;
  schemaVersion: number;
};

const ROLLBACK_HINT =
  '스토어 빌드와 함께 내고 --min-native 를 그 버전으로 둔다 (app-release 스킬 "지원 빌드")';

/**
 * 이 번들을 받을 수 있는 지원 스토어 빌드(`minNative ≤ 빌드 버전 ≤ 앱 버전`) 중, 이 번들이 쓴 기기 레코드를 내장 번들이
 * 읽지 못하는 것. 번들이 halt·롤백되거나 ready 전에 죽으면 기기는 내장 번들로 돌아오는데, 내장 번들은 자기 스키마보다
 * 높은 버전의 행을 격리한다 (계좌·종목이 사라져 보인다).
 *
 * 기기 행의 버전은 쓴 번들의 `MIN_SCHEMA` 라서, 확장만 한(`SCHEMA_VERSION` 만 올린) 번들은 옛 빌드에 보낼 수 있다.
 * 다만 확장 중 검증 완화(범위·길이·null·enum 을 open 으로 등)는 새 값을 옛 빌드의 읽기 검증이 거부하니 막는다.
 * 깨는 변경(`MIN_SCHEMA` 를 올림)도 막는다.
 */
export function schemaProblems(state: PublishState): string[] {
  const minNative = state.minNative ?? state.appVersion;
  if (!APP_VERSION.test(minNative) || !APP_VERSION.test(state.appVersion)) return [];
  const problems: string[] = [];
  for (const build of state.supportedBuilds) {
    if (compareVersions(build.version, minNative) < 0) continue;
    if (compareVersions(build.version, state.appVersion) > 0) continue;
    if (build.schemaVersion >= state.schemaVersion) continue;
    const target = `${build.platform} ${build.version}(${build.build}) (내장 스키마 ${build.schemaVersion})`;
    if (state.minSchema > build.schemaVersion) {
      problems.push(
        `MIN_SCHEMA ${state.minSchema} 번들이 ${target} 에 간다 — 깨는 변경이라 롤백되면 이 번들이 쓴 레코드를 ` +
          `내장 번들이 격리한다. ${ROLLBACK_HINT}`
      );
      continue;
    }
    const unreadable = state.oldAppUnreadable?.[build.schemaVersion];
    if (unreadable === undefined) {
      problems.push(
        `${target} 가 이 번들이 쓴 레코드를 읽는지 확인하지 못했다 (schema:old-app-reads ${build.schemaVersion})`
      );
    } else if (unreadable.length > 0) {
      problems.push(
        `SCHEMA_VERSION ${state.schemaVersion} 번들이 ${target} 에 간다 — 롤백되면 내장 번들이 이 번들이 쓴 값을 ` +
          `거부해 레코드를 격리한다 (${unreadable.join(", ")}). 검증 완화를 빼거나, ${ROLLBACK_HINT}`
      );
    }
  }
  return problems;
}

/**
 * `schema:old-app-reads` 출력(pnpm 머리말 뒤 마지막 줄의 JSON)을 읽는다. 모양이 틀리면 null (확인하지 못함 → 막는다).
 */
export function parseOldAppReads(stdout: string): Record<number, string[]> | null {
  const line = stdout.trim().split("\n").at(-1) ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
  const result: Record<number, string[]> = {};
  for (const [version, changes] of Object.entries(parsed)) {
    if (!/^\d+$/.test(version)) return null;
    if (!Array.isArray(changes) || !changes.every((c) => typeof c === "string")) return null;
    result[Number(version)] = changes;
  }
  return result;
}

/** publish 를 막는 이유들 (빌드 전에 본다). 비어 있으면 낼 수 있다. */
export function publishProblems(state: PublishState): string[] {
  const problems: string[] = [];
  if (state.dirty) {
    problems.push(
      "커밋하지 않은 변경이 있다 — 번들의 커밋 sha(SEEDBOOK_APP_BUILD)가 빌드를 가리키지 못한다"
    );
  }
  if (state.onMain === null)
    problems.push("HEAD 가 origin/main 에 있는지 확인하지 못했다 (git fetch origin main)");
  else if (!state.onMain) {
    problems.push(
      "HEAD 가 origin/main 에 없다 — main 에 머지된 커밋에서만 낸다 (git checkout origin/main)"
    );
  }
  const appVersionOk = APP_VERSION.test(state.appVersion);
  if (!appVersionOk) {
    problems.push(
      `apps/mobile/package.json version 은 major.minor.patch 여야 한다: ${state.appVersion}`
    );
  }
  if (state.minNative !== null) {
    if (!APP_VERSION.test(state.minNative)) {
      problems.push(`--min-native 는 major.minor.patch 여야 한다: ${state.minNative}`);
    } else if (appVersionOk && compareVersions(state.minNative, state.appVersion) > 0) {
      problems.push(
        `--min-native ${state.minNative} 가 앱 버전 ${state.appVersion} 보다 높다 — 받을 바이너리가 없다`
      );
    }
  }
  if (!state.serverFirst) {
    problems.push(
      "운영 서버가 이 커밋을 아직 담고 있지 않다 (서버 먼저) — deploy-server.yml 배포가 끝난 뒤 다시 낸다"
    );
  }
  problems.push(...schemaProblems(state));
  return problems;
}

/** `op run` 인자 — 필요한 참조 파일만 읽게 한다. publish 는 서명 키(+ 올릴 때 운영자 토큰), 나머지는 운영자 토큰. */
export function bundleOpRunArgs(
  args: { command: "publish"; dryRun: boolean } | { command: "promote" | "halt" | "list" },
  scriptArgs: readonly string[]
): string[] {
  const envFiles =
    args.command === "publish"
      ? [OP_SIGNING_ENV_FILE, ...(args.dryRun ? [] : [OP_ADMIN_ENV_FILE])]
      : [OP_ADMIN_ENV_FILE];
  return [
    "run",
    ...envFiles.map((file) => `--env-file=${file}`),
    "--",
    "node",
    APP_BUNDLE_SCRIPT,
    ...scriptArgs,
  ];
}

/** dev 전용 값을 빼고 커밋 sha·운영 API 주소를 넣은 번들 빌드 env (Fastfile beta_local 과 같은 규칙). */
export function releaseBuildEnv(
  base: Record<string, string | undefined>,
  { sha, apiBaseUrl }: { sha: string; apiBaseUrl: string }
): Record<string, string | undefined> {
  const env = { ...base };
  for (const name of ["CAP_SERVER_URL", "SEEDBOOK_DEV_APP", "SEEDBOOK_OTA_CHANNEL"])
    delete env[name];
  return { ...env, SEEDBOOK_APP_BUILD: sha, SEEDBOOK_API_BASE_URL: apiBaseUrl };
}
