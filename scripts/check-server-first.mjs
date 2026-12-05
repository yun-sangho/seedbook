#!/usr/bin/env node
// 앱 릴리스 앞 "서버 먼저" 확인 — bundle:local publish(apps/mobile/scripts/bundle-local.ts)·release:ios-local·
// release:android-local(apps/mobile/scripts/release-local.ts) 이 빌드 전에 부른다.
// 운영 `/api/health` 의 version(운영 서버의 커밋)이 릴리스할 커밋을 담고 있는지 GitHub compare 로 본다
// (같은 커밋이거나 운영이 그 뒤의 main 커밋). 운영이 뒤(behind)면 그 사이 바뀐 파일을 GitHub compare 로 받아, 하나도
// deploy-server.yml 의 push paths 에 걸리지 않으면 통과 (앱만 바뀐 커밋은 서버를 배포하지 않는다 — 운영 서버 코드가 같다).
// 아니면 exit 1 — 그 번들이 부르는 API 가 운영에 없을 수 있다.
// --skip 이면 막지 않고 경고만 남긴다. 운영에는 읽기만 한다.
//
//   node scripts/check-server-first.mjs <sha> --server <운영 주소> [--skip]

import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { serverFirstVerdict } from "./check-deploy-lib.mjs";

const HEALTH_ATTEMPTS = 3;
const HEALTH_RETRY_MS = 5_000;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { server: { type: "string" }, skip: { type: "boolean", default: false } },
});
const sha = positionals[0];
if (!sha || !values.server) {
  console.error("usage: node scripts/check-server-first.mjs <sha> --server <url> [--skip]");
  process.exit(2);
}

/** 운영 `/api/health` 의 version. 받지 못하면 그 이유 */
async function servedVersion(url) {
  let error = null;
  for (let attempt = 1; attempt <= HEALTH_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (res.status === 200) {
        const body = await res.json();
        return { version: typeof body.version === "string" ? body.version : null, error: null };
      }
      error = `${url} returned ${res.status}`;
    } catch (cause) {
      error = `${url}: ${cause}`;
    }
    if (attempt < HEALTH_ATTEMPTS) await sleep(HEALTH_RETRY_MS);
  }
  return { version: null, error };
}

/** GitHub compare `{sha}...{version}` 의 status (ahead = 운영이 릴리스 커밋 뒤의 커밋) */
function compareStatus(version) {
  try {
    return execFileSync(
      "gh",
      ["api", `repos/{owner}/{repo}/compare/${sha}...${version}`, "--jq", ".status"],
      { encoding: "utf8" }
    ).trim();
  } catch {
    return null;
  }
}

/** compare API 가 주는 파일 수 상한 — 이만큼 오면 잘렸을 수 있다 */
const COMPARE_FILES_LIMIT = 300;

/**
 * 운영 커밋(version)..릴리스 커밋(sha) 사이 바뀐 파일 (이름 바꾼 파일은 옛 이름도). 받지 못하면 null
 * @returns {{ files: string[], truncated: boolean } | null}
 */
function changedFilesSince(version) {
  try {
    const out = execFileSync(
      "gh",
      [
        "api",
        `repos/{owner}/{repo}/compare/${version}...${sha}`,
        "--jq",
        "{count: (.files | length), names: [.files[] | .filename, (.previous_filename // empty)]}",
      ],
      { encoding: "utf8" }
    );
    const { count, names } = JSON.parse(out);
    return { files: names, truncated: count >= COMPARE_FILES_LIMIT };
  } catch {
    return null;
  }
}

const { version, error } = await servedVersion(`${values.server.replace(/\/$/, "")}/api/health`);
const status = version && version !== sha ? compareStatus(version) : null;
const verdict = serverFirstVerdict({
  sha,
  version,
  compareStatus: status,
  changedFiles: status === "behind" ? changedFilesSince(version) : null,
  error,
  skip: values.skip,
});

if (verdict.level === "ok") {
  console.log(verdict.message);
} else if (verdict.level === "warning") {
  console.log(`::warning title=server-first check skipped::${verdict.message}`);
} else {
  console.log(`::error title=server not deployed yet::${verdict.message}`);
  process.exit(1);
}
