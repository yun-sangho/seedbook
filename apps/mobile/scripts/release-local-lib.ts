/**
 * `pnpm release:ios-local`·`pnpm release:android-local` 의 순수 로직 (scripts/release-local.ts). 인자 읽기, 빌드 전 확인,
 * 1Password 참조 파일에서 항목 찾기, `op run … -- bundle exec fastlane <플랫폼> <lane>` 인자.
 */

export type Platform = "ios" | "android";

/** 플랫폼별 1Password 참조 파일 (apps/mobile 기준) 과 fastlane lane. */
export const RELEASE_TARGETS = {
  ios: { opEnvFile: "fastlane/release.op.env", lane: "beta_local" },
  android: { opEnvFile: "fastlane/android-release.op.env", lane: "release_local" },
} as const satisfies Record<Platform, { opEnvFile: string; lane: string }>;

/**
 * - `upload`: iOS 를 TestFlight 에 올린다 (`--no-upload` 면 서명된 .ipa 까지). Android 는 늘 false — Play 업로드는
 *   아직 끔 (Play 계정이 생기면 더한다), 서명된 .aab 까지만 만든다.
 * - `skipServerCheck`: 서버 먼저 확인을 경고로만 (급할 때만).
 * - `buildNumber`: 빌드 번호 바닥값 (없으면 lane 이 정한다).
 */
export type ReleaseArgs = {
  platform: Platform;
  upload: boolean;
  skipServerCheck: boolean;
  buildNumber: string | null;
};

const USAGE = {
  ios: "pnpm release:ios-local [--no-upload] [--skip-server-check] [--build-number <n>]",
  android: "pnpm release:android-local [--skip-server-check] [--build-number <n>]",
};

export function parseReleaseArgs(platform: Platform, argv: readonly string[]): ReleaseArgs {
  const args: ReleaseArgs = {
    platform,
    upload: platform === "ios",
    skipServerCheck: false,
    buildNumber: null,
  };
  const usageError = (message: string) => new Error(`${message} — ${USAGE[platform]}`);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === "--") continue;
    if (arg === "--no-upload" && platform === "ios") args.upload = false;
    else if (arg === "--skip-server-check") args.skipServerCheck = true;
    else if (arg === "--build-number") {
      const value = argv[i + 1];
      if (value === undefined || !/^[1-9]\d*$/.test(value))
        throw usageError(`--build-number 는 양의 정수여야 한다: ${value ?? "(없음)"}`);
      args.buildNumber = value;
      i++;
    } else throw usageError(`모르는 인자 ${arg}`);
  }
  return args;
}

/** 참조 파일이 쓰는 1Password 항목 (`op://<금고>/<항목>/…` 의 앞 두 칸, 한 번씩). 빌드 전에 열어 봐 잠금·연동·없는 항목을 알린다. */
export function opItemsOf(envFile: string): { vault: string; item: string }[] {
  const seen = new Map<string, { vault: string; item: string }>();
  for (const line of envFile.split("\n")) {
    if (line.trimStart().startsWith("#")) continue;
    for (const [, vault, item] of line.matchAll(/op:\/\/([^/"'\s]+)\/([^/"'\s]+)\//g)) {
      if (vault && item) seen.set(`${vault}/${item}`, { vault, item });
    }
  }
  return [...seen.values()];
}

/** 참조 파일이 쓰는 금고 ID 들 (op:// 의 첫 칸). */
export function opVaultsOf(envFile: string): string[] {
  return [...new Set(opItemsOf(envFile).map(({ vault }) => vault))];
}

export type ReleaseState = {
  /** `git status --porcelain` 이 비어 있지 않음 */
  dirty: boolean;
  /** HEAD 가 origin/main 의 조상(또는 그 자체)인지. 확인하지 못했으면 null */
  onMain: boolean | null;
  /** scripts/check-server-first.mjs 가 통과했는지 (`--skip` 이면 늘 통과) */
  serverFirst: boolean;
};

/**
 * 빌드 전 확인 — 깨끗한 체크아웃, main 에 머지된 커밋, 서버 먼저 (예전 release-app.yml 의 plan·ci 와 같은 몫).
 * 스토어에 올릴 때(`upload`)는 하나라도 있으면 멈추고, 올리지 않을 때는 경고로만 남긴다.
 * 커밋 안 한 변경은 lane 도 막는다 (번들의 커밋 sha 가 빌드를 가리키지 못한다).
 */
export function releaseProblems(state: ReleaseState): string[] {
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
      "HEAD 가 origin/main 에 없다 — main 에 머지된(CI 를 통과한) 커밋에서만 낸다 (git checkout --detach origin/main)"
    );
  }
  if (!state.serverFirst) {
    problems.push(
      "운영 서버가 이 커밋을 아직 담고 있지 않다 (서버 먼저) — deploy-server.yml 배포가 끝난 뒤 다시 낸다"
    );
  }
  return problems;
}

/** `op` 에 넘길 인자 — `op run --env-file=… -- bundle exec fastlane <플랫폼> <lane> [upload:false]`. */
export function opRunArgs({
  platform,
  upload,
}: Pick<ReleaseArgs, "platform" | "upload">): string[] {
  const { opEnvFile, lane } = RELEASE_TARGETS[platform];
  return [
    "run",
    `--env-file=${opEnvFile}`,
    "--",
    "bundle",
    "exec",
    "fastlane",
    platform,
    lane,
    ...(platform === "ios" && !upload ? ["upload:false"] : []),
  ];
}

/** JDK 21 홈 후보 — Capacitor 8 / Gradle 8.14 는 JDK 21 에서 돈다 (25 는 안 된다). 앞의 것부터 본다. */
export function jdk21Candidates(env: Record<string, string | undefined>): string[] {
  return [
    env.JAVA_HOME,
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home",
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home",
  ].filter((home): home is string => Boolean(home));
}

/** `java -version` 출력(stderr)이 JDK 21 인지. */
export function isJdk21(versionOutput: string): boolean {
  return /version "21[".]/.test(versionOutput);
}
