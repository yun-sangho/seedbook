#!/usr/bin/env node
// OTA 번들 publish 를 이 실행에서 내도 되는지 — deploy-bundle.yml 이 빌드·서명·업로드 전에 부른다.
// 손으로 돌리면 main 에서만, bundle-v* 태그 push 면 태그 버전 == apps/mobile/package.json version 이고
// 태그 커밋이 origin/main 에 있을 때만 (판정은 app-bundle-lib.mjs `bundlePublishVerdict`). 아니면 exit 1.
// origin/main 을 볼 수 있게 checkout 은 fetch-depth: 0 이어야 한다.
//
//   node scripts/check-bundle-publish.mjs --event <github.event_name> --ref <github.ref> --sha <커밋>

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { bundlePublishVerdict } from "./app-bundle-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const { values } = parseArgs({
  options: {
    event: { type: "string" },
    ref: { type: "string" },
    sha: { type: "string" },
    main: { type: "string", default: "origin/main" },
  },
});
if (!values.event || !values.ref || !values.sha) {
  console.error(
    "usage: node scripts/check-bundle-publish.mjs --event <name> --ref <ref> --sha <sha> [--main origin/main]"
  );
  process.exit(2);
}

/** 커밋이 main 의 조상(또는 main 그 자체)인지. git 이 답하지 못하면 null */
function isOnMain(sha, main) {
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", sha, main], { cwd: ROOT, stdio: "pipe" });
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    console.error(String(error.stderr ?? error));
    return null;
  }
}

const appVersion = JSON.parse(readFileSync(join(ROOT, "apps/mobile/package.json"), "utf8")).version;
const verdict = bundlePublishVerdict({
  event: values.event,
  ref: values.ref,
  appVersion,
  onMain: values.event === "push" ? isOnMain(values.sha, values.main) : null,
});

if (verdict.ok) {
  console.log(verdict.message);
} else {
  console.log(`::error title=bundle publish refused::${verdict.message}`);
  process.exit(1);
}
