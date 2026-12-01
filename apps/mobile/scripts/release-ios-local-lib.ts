/**
 * `pnpm release:ios-local` 의 순수 로직 (scripts/release-ios-local.ts). 1Password 참조 파일에서 금고를 찾고,
 * 인자를 `op run … -- bundle exec fastlane ios beta_local` 의 op 인자로 바꾼다.
 */

export const OP_ENV_FILE = "fastlane/release.op.env";

export type ReleaseArgs = { upload: boolean };

const USAGE = "pnpm release:ios-local [--no-upload]";

export function parseReleaseArgs(argv: readonly string[]): ReleaseArgs {
  let upload = true;
  for (const arg of argv) {
    if (arg === "--no-upload") upload = false;
    else if (arg !== "--") throw new Error(`모르는 인자 ${arg} — ${USAGE}`);
  }
  return { upload };
}

/** 참조 파일이 쓰는 금고 ID 들 (op:// 의 첫 칸). 미리 열어 봐 잠금·연동 문제를 빌드 전에 알린다. */
export function opVaultsOf(envFile: string): string[] {
  const vaults = new Set<string>();
  for (const line of envFile.split("\n")) {
    if (line.trimStart().startsWith("#")) continue;
    for (const [, vault] of line.matchAll(/op:\/\/([^/"'\s]+)\//g)) {
      if (vault) vaults.add(vault);
    }
  }
  return [...vaults];
}

/** `op` 에 넘길 인자 — `op run --env-file=… -- bundle exec fastlane ios beta_local [upload:false]`. */
export function opRunArgs({ upload }: ReleaseArgs): string[] {
  return [
    "run",
    `--env-file=${OP_ENV_FILE}`,
    "--",
    "bundle",
    "exec",
    "fastlane",
    "ios",
    "beta_local",
    ...(upload ? [] : ["upload:false"]),
  ];
}
