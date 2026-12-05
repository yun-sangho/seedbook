import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SUPPORTED_BUILDS } from "../../../packages/domain/src/supported-builds.ts";
import { MIN_SCHEMA, SCHEMA_VERSION } from "../../../packages/domain/src/version.ts";
import {
  type BundleArgs,
  bundleOpRunArgs,
  OP_ADMIN_ENV_FILE,
  OP_SIGNING_ENV_FILE,
  parseBundleArgs,
  parseOldAppReads,
  publishProblems,
  releaseBuildEnv,
} from "./bundle-local-lib.ts";
import { opVaultsOf } from "./release-local-lib.ts";

/**
 * 맥에서 운영 OTA 번들을 낸다 (`pnpm --filter @seedbook/mobile bundle:local <publish|promote|halt|list>`,
 * apps/mobile README "OTA 번들"). 번들 서명 키·운영자 토큰은 1Password 에서 `op run` 으로 읽어 scripts/app-bundle.mjs
 * 프로세스 env 로만 넘긴다 — 값이 디스크·쉘 기록에 남지 않고, Vite 빌드 env 에도 들어가지 않는다.
 *
 * publish 는 빌드 전에 깨끗한 체크아웃·HEAD 가 origin/main 에 있음·버전 규칙·서버 먼저(scripts/check-server-first.mjs)를
 * 본다. `--dry-run` 은 같은 확인(실패해도 경고만 하고 계속)·빌드·서명·서명 확인까지 하고 올리지 않는다.
 */
const MOBILE_ROOT = join(import.meta.dirname, "..");
const REPO_ROOT = join(MOBILE_ROOT, "../..");
const DEFAULT_SERVER = "https://seedbook.boogie.ing";

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function git(args: string[]) {
  return spawnSync("git", args, { cwd: REPO_ROOT, encoding: "utf8" });
}

/** GitHub Variable (공개 값만 — 앱 공개 키·운영 주소). 이미 env 에 있으면 그 값. 못 읽으면 빈 문자열. */
function githubVariable(envName: string, variable: string): string {
  const fromEnv = process.env[envName]?.trim();
  if (fromEnv) return fromEnv;
  const result = spawnSync("gh", ["variable", "get", variable], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout.trim() : "";
}

/** op 가 있고, 이 명령이 읽을 참조 파일의 금고를 열 수 있는지 (Touch ID 승인을 여기서 받는다). */
function checkOp(envFiles: readonly string[]) {
  if (spawnSync("op", ["--version"], { encoding: "utf8" }).error) {
    fail(
      "1Password CLI(op)가 없다. `brew install 1password-cli` 뒤 1Password 앱 → 설정 → 개발자 → " +
        '"1Password CLI 와 연동" 을 켠다.'
    );
  }
  const vaults = new Set(
    envFiles.flatMap((file) => opVaultsOf(readFileSync(join(MOBILE_ROOT, file), "utf8")))
  );
  for (const vault of vaults) {
    const check = spawnSync("op", ["vault", "get", vault, "--format", "json"], {
      stdio: ["inherit", "ignore", "pipe"],
      encoding: "utf8",
    });
    if (check.status !== 0) {
      fail(
        `1Password 금고 ${vault} 를 열 수 없다: ${check.stderr.trim()}\n` +
          '1Password 앱을 잠금 해제하고, 설정 → 개발자 → "1Password CLI 와 연동" 을 켠 뒤 Touch ID 승인을 한다.\n' +
          `금고·항목이 바뀌었으면 apps/mobile/${envFiles.join("·")} 의 참조를 고친다.`
      );
    }
  }
}

function runOp(
  args: BundleArgs,
  scriptArgs: string[],
  extraEnv: Record<string, string> = {}
): never {
  const run = spawnSync("op", bundleOpRunArgs(args, scriptArgs), {
    cwd: MOBILE_ROOT,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  process.exit(run.status ?? 1);
}

/** 지원 빌드의 스키마 버전마다, 그 버전 앱이 이 커밋의 번들이 쓴 기기 행을 읽지 못하게 하는 정의 변경. */
function oldAppUnreadable(): Record<number, string[]> | null {
  const versions = [...new Set(SUPPORTED_BUILDS.map((build) => build.schemaVersion))];
  const result = spawnSync(
    "pnpm",
    ["--filter", "@seedbook/domain", "schema:old-app-reads", ...versions.map(String)],
    { cwd: REPO_ROOT, encoding: "utf8" }
  );
  if (result.status !== 0) {
    console.error(result.stderr);
    return null;
  }
  return parseOldAppReads(result.stdout);
}

/** HEAD 가 origin/main 의 조상(또는 그 자체)인지. 확인하지 못하면 null */
function headOnMain(): boolean | null {
  if (git(["fetch", "--quiet", "origin", "main"]).status !== 0) return null;
  const result = git(["merge-base", "--is-ancestor", "HEAD", "origin/main"]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  return null;
}

function publish(args: Extract<BundleArgs, { command: "publish" }>, server: string): never {
  checkOp(args.dryRun ? [OP_SIGNING_ENV_FILE] : [OP_SIGNING_ENV_FILE, OP_ADMIN_ENV_FILE]);

  const sha = git(["rev-parse", "HEAD"]).stdout.trim();
  const appVersion = JSON.parse(readFileSync(join(MOBILE_ROOT, "package.json"), "utf8")).version;
  console.log(`확인: ${sha.slice(0, 7)} 앱 ${appVersion} → ${server}`);
  const serverFirst = spawnSync(
    "node",
    [join(REPO_ROOT, "scripts/check-server-first.mjs"), sha, "--server", server],
    { cwd: REPO_ROOT, stdio: "inherit" }
  );
  const problems = publishProblems({
    dirty: git(["status", "--porcelain"]).stdout.trim() !== "",
    onMain: headOnMain(),
    appVersion,
    minNative: args.minNative,
    serverFirst: serverFirst.status === 0,
    schemaVersion: SCHEMA_VERSION,
    minSchema: MIN_SCHEMA,
    oldAppUnreadable: oldAppUnreadable(),
    supportedBuilds: SUPPORTED_BUILDS,
  });
  if (problems.length > 0) {
    const list = problems.map((problem) => `- ${problem}`).join("\n");
    if (!args.dryRun) fail(`publish 를 멈춘다 (빌드 전):\n${list}`);
    console.warn(`\n경고 — 실제 publish 라면 여기서 멈춘다 (dry-run 이라 계속):\n${list}\n`);
  }

  const publicKey = githubVariable("APP_BUNDLE_PUBLIC_KEY", "APP_BUNDLE_PUBLIC_KEY");
  if (!publicKey)
    fail(
      "앱 공개 키를 못 읽었다 — `gh auth status` 와 GitHub Variable APP_BUNDLE_PUBLIC_KEY 를 확인한다"
    );

  const build = spawnSync("pnpm", ["build"], {
    cwd: MOBILE_ROOT,
    stdio: "inherit",
    env: releaseBuildEnv(process.env, { sha, apiBaseUrl: server }),
  });
  if (build.status !== 0) fail("앱 화면 빌드(vite build)가 실패했다");

  runOp(
    args,
    [
      "publish",
      "--server",
      server,
      "--build",
      sha,
      // 번들 id 의 뒷부분 — 같은 커밋을 다시 올려도 겹치지 않게 (Actions 의 run 번호 대신).
      "--run",
      String(Math.floor(Date.now() / 1000)),
      ...(args.minNative ? ["--min-native", args.minNative] : []),
      ...(args.dryRun ? ["--dry-run"] : []),
    ],
    { APP_BUNDLE_PUBLIC_KEY: publicKey }
  );
}

let args: BundleArgs;
try {
  args = parseBundleArgs(process.argv.slice(2));
} catch (error) {
  fail((error as Error).message);
}

const server = githubVariable("SEEDBOOK_API_BASE_URL", "BETTER_AUTH_URL") || DEFAULT_SERVER;

if (args.command === "publish") publish(args, server);
checkOp([OP_ADMIN_ENV_FILE]);
switch (args.command) {
  case "promote":
    runOp(args, ["promote", args.id, "--server", server, "--rollout", String(args.rolloutPercent)]);
    break;
  case "halt":
    runOp(args, ["halt", args.id, "--server", server, "--reason", args.reason]);
    break;
  case "list":
    runOp(args, ["list", "--server", server]);
}
