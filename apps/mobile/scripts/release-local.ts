import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  isJdk21,
  jdk21Candidates,
  opItemsOf,
  opRunArgs,
  type Platform,
  parseReleaseArgs,
  RELEASE_TARGETS,
  type ReleaseArgs,
  releaseProblems,
} from "./release-local-lib.ts";

/**
 * 맥에서 스토어 릴리스 빌드를 만든다 (apps/mobile README "릴리스") — GitHub Actions 로는 앱을 빌드하지 않는다.
 *   - `pnpm release:ios-local [--no-upload]`: archive → TestFlight (fastlane `ios beta_local`). `--no-upload` 는 서명된 .ipa 까지.
 *   - `pnpm release:android-local`: 업로드 키로 서명한 .aab (fastlane `android release_local`). Play 업로드는 아직 끔.
 * 키는 1Password 에서 `op run` 으로 읽어 fastlane 프로세스 env 로만 넘긴다 — 값이 디스크·쉘 기록에 남지 않고, op run 이
 * 출력에 나온 값을 가린다. 빌드 전에 깨끗한 체크아웃·HEAD 가 origin/main 에 있음·서버 먼저(scripts/check-server-first.mjs)를
 * 본다 — 스토어에 올릴 때는 틀리면 멈추고, 올리지 않을 때는 경고만 한다.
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

/** HEAD 가 origin/main 의 조상(또는 그 자체)인지. 확인하지 못하면 null */
function headOnMain(): boolean | null {
  if (git(["fetch", "--quiet", "origin", "main"]).status !== 0) return null;
  const result = git(["merge-base", "--is-ancestor", "HEAD", "origin/main"]);
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  return null;
}

/** 운영 주소 — env SEEDBOOK_API_BASE_URL, 없으면 GitHub Variable BETTER_AUTH_URL (공개 값). */
function serverUrl(): string {
  const fromEnv = process.env.SEEDBOOK_API_BASE_URL?.trim();
  if (fromEnv) return fromEnv;
  const result = spawnSync("gh", ["variable", "get", "BETTER_AUTH_URL"], {
    cwd: REPO_ROOT,
    encoding: "utf8",
  });
  return (result.status === 0 && result.stdout.trim()) || DEFAULT_SERVER;
}

/** op 가 있고, 참조 파일의 항목을 모두 열 수 있는지 (Touch ID 승인을 여기서 받는다). 출력(항목 정보)은 버린다. */
function checkOp(opEnvFile: string) {
  if (spawnSync("op", ["--version"], { encoding: "utf8" }).error) {
    fail(
      "1Password CLI(op)가 없다. `brew install 1password-cli` 뒤 1Password 앱 → 설정 → 개발자 → " +
        '"1Password CLI 와 연동" 을 켠다.'
    );
  }
  for (const { vault, item } of opItemsOf(readFileSync(join(MOBILE_ROOT, opEnvFile), "utf8"))) {
    const check = spawnSync("op", ["item", "get", item, "--vault", vault, "--format", "json"], {
      stdio: ["inherit", "ignore", "pipe"],
      encoding: "utf8",
    });
    if (check.status !== 0) {
      fail(
        `1Password 항목 ${item} (금고 ${vault}) 를 열 수 없다: ${check.stderr.trim()}\n` +
          '1Password 앱을 잠금 해제하고, 설정 → 개발자 → "1Password CLI 와 연동" 을 켠 뒤 Touch ID 승인을 한다.\n' +
          `항목이 없으면 apps/mobile/README.md "릴리스" 대로 만든다. 금고·항목이 바뀌었으면 apps/mobile/${opEnvFile} 의 참조를 고친다.`
      );
    }
  }
}

function checkBeforeBuild(args: ReleaseArgs) {
  const sha = git(["rev-parse", "HEAD"]).stdout.trim();
  const server = serverUrl();
  console.log(`확인: ${sha.slice(0, 7)} → ${server}`);
  const serverFirst = spawnSync(
    "node",
    [
      join(REPO_ROOT, "scripts/check-server-first.mjs"),
      sha,
      "--server",
      server,
      ...(args.skipServerCheck ? ["--skip"] : []),
    ],
    { cwd: REPO_ROOT, stdio: "inherit" }
  );
  const problems = releaseProblems({
    dirty: git(["status", "--porcelain"]).stdout.trim() !== "",
    onMain: headOnMain(),
    serverFirst: serverFirst.status === 0,
  });
  if (problems.length === 0) return;
  const list = problems.map((problem) => `- ${problem}`).join("\n");
  if (args.upload) fail(`스토어에 올리기 전에 멈춘다 (빌드 전):\n${list}`);
  console.warn(`\n경고 — 스토어에 올린다면 여기서 멈춘다 (올리지 않으니 계속):\n${list}\n`);
}

/** Android 빌드 env — JDK 21·Android SDK 를 찾아 넣는다. 못 찾으면 할 일을 알리고 멈춘다. */
function androidEnv(): Record<string, string> {
  const javaHome = jdk21Candidates(process.env).find((home) => {
    const java = spawnSync(join(home, "bin/java"), ["-version"], { encoding: "utf8" });
    return java.status === 0 && isJdk21(java.stderr);
  });
  if (!javaHome) {
    fail(
      "JDK 21 을 찾지 못했다 (Capacitor 8 / Gradle 8.14 는 21 에서 돈다) — `brew install openjdk@21` 또는 JAVA_HOME 을 JDK 21 로"
    );
  }
  const androidHome = process.env.ANDROID_HOME || join(homedir(), "Library/Android/sdk");
  if (!existsSync(androidHome)) {
    fail(
      `Android SDK 를 찾지 못했다: ${androidHome} — Android Studio 로 SDK 를 깔거나 ANDROID_HOME 을 둔다`
    );
  }
  return { JAVA_HOME: javaHome, ANDROID_HOME: androidHome };
}

const platform = process.argv[2] as Platform;
if (!(platform in RELEASE_TARGETS)) fail(`플랫폼은 ios 또는 android: ${platform}`);

let args: ReleaseArgs;
try {
  args = parseReleaseArgs(platform, process.argv.slice(3));
} catch (error) {
  fail((error as Error).message);
}

const extraEnv: Record<string, string> = platform === "android" ? androidEnv() : {};
if (args.buildNumber) extraEnv.SEEDBOOK_BUILD_NUMBER = args.buildNumber;
checkOp(RELEASE_TARGETS[platform].opEnvFile);
checkBeforeBuild(args);

const run = spawnSync("op", opRunArgs(args), {
  cwd: MOBILE_ROOT,
  stdio: "inherit",
  env: { ...process.env, ...extraEnv },
});
process.exit(run.status ?? 1);
