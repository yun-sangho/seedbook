import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OP_ENV_FILE, opRunArgs, opVaultsOf, parseReleaseArgs } from "./release-ios-local-lib.ts";

/**
 * 맥에서 iOS 앱을 archive → TestFlight 에 올린다 (`pnpm release:ios-local [--no-upload]`, apps/mobile README "릴리스").
 * App Store Connect API 키는 1Password 에서 `op run` 으로 읽어 fastlane 프로세스 env 로만 넘긴다 — 값이 디스크·쉘
 * 기록에 남지 않고, op run 이 출력에 나온 값을 가린다. `--no-upload` 는 서명된 .ipa 를 build/ 에 만들고 멈춘다.
 */
const MOBILE_ROOT = join(import.meta.dirname, "..");

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

let args: ReturnType<typeof parseReleaseArgs>;
try {
  args = parseReleaseArgs(process.argv.slice(2));
} catch (error) {
  fail((error as Error).message);
}

const version = spawnSync("op", ["--version"], { encoding: "utf8" });
if (version.error) {
  fail(
    "1Password CLI(op)가 없다. `brew install 1password-cli` 뒤 1Password 앱 → 설정 → 개발자 → " +
      '"1Password CLI 와 연동" 을 켠다.'
  );
}

const vaults = opVaultsOf(readFileSync(join(MOBILE_ROOT, OP_ENV_FILE), "utf8"));
for (const vault of vaults) {
  // 연동이 켜져 있으면 여기서 Touch ID·앱 잠금 해제를 묻는다. 출력(금고 정보)은 버린다.
  const check = spawnSync("op", ["vault", "get", vault, "--format", "json"], {
    stdio: ["inherit", "ignore", "pipe"],
    encoding: "utf8",
  });
  if (check.status !== 0) {
    fail(
      `1Password 금고 ${vault} 를 열 수 없다: ${check.stderr.trim()}\n` +
        '1Password 앱을 잠금 해제하고, 설정 → 개발자 → "1Password CLI 와 연동" 을 켠 뒤 Touch ID 승인을 한다.\n' +
        `금고·항목이 바뀌었으면 apps/mobile/${OP_ENV_FILE} 의 참조를 고친다.`
    );
  }
}

const run = spawnSync("op", opRunArgs(args), { cwd: MOBILE_ROOT, stdio: "inherit" });
process.exit(run.status ?? 1);
