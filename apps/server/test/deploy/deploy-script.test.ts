import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// deploy/deploy.sh (운영 서버의 web 교체·자동 롤백) 흐름을 가짜 docker 로 본다.
// 실제 compose 로 재현한 결과는 PR 본문 (healthcheck·--wait·롤백).

const SCRIPT = resolve(__dirname, "../../../../deploy/deploy.sh");
const OLD = "a".repeat(40);
const NEW = "b".repeat(40);

// 가짜 docker: 부른 명령을 calls.log 에 남기고, 태그(WEB_IMAGE_TAG)별 동작은 같은 폴더의 파일로 정한다.
//   pull-fails/<tag>  → pull 실패      unhealthy/<tag> → up --wait 실패
//   version/<tag>     → /api/health version (없으면 태그 그대로)
const FAKE_DOCKER = `#!/usr/bin/env bash
dir=$(dirname "$0")
echo "WEB_IMAGE_TAG=$WEB_IMAGE_TAG $*" >> "$dir/calls.log"
args=" $* "
case "$args" in
  *" pull "*) [ -e "$dir/pull-fails/$WEB_IMAGE_TAG" ] && exit 1; exit 0 ;;
  *" up "*) [ -e "$dir/unhealthy/$WEB_IMAGE_TAG" ] && { echo "container web-1 is unhealthy" >&2; exit 1; }; exit 0 ;;
  *" exec "*) if [ -e "$dir/version/$WEB_IMAGE_TAG" ]; then cat "$dir/version/$WEB_IMAGE_TAG"; else echo "$WEB_IMAGE_TAG"; fi ;;
  *" logs "*) echo "web-1 | [server] failed to start: migration error" ;;
esac
exit 0
`;

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "deploy-sh-"));
  const bin = join(dir, "bin");
  spawnSync("mkdir", [
    "-p",
    bin,
    join(bin, "pull-fails"),
    join(bin, "unhealthy"),
    join(bin, "version"),
  ]);
  writeFileSync(join(bin, "docker"), FAKE_DOCKER);
  chmodSync(join(bin, "docker"), 0o755);
  copyFileSync(SCRIPT, join(dir, "deploy.sh"));
  writeFileSync(join(dir, "test.env"), `DATABASE_URL=x\nWEB_IMAGE_TAG=${OLD}\nWEB_PORT=1\n`);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function mark(kind: "pull-fails" | "unhealthy" | "version", tag: string, content = "") {
  writeFileSync(join(dir, "bin", kind, tag), content);
}

function deploy(tag: string) {
  const result = spawnSync("bash", [join(dir, "deploy.sh"), tag], {
    encoding: "utf8",
    env: {
      PATH: `${join(dir, "bin")}:/usr/bin:/bin`,
      DEPLOY_ENV_FILE: "test.env",
    },
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

const envFile = () => readFileSync(join(dir, "test.env"), "utf8");
const calls = () =>
  readFileSync(join(dir, "bin", "calls.log"), "utf8")
    .trim()
    .split("\n");
const upCalls = () => calls().filter((line) => line.includes(" up "));

describe("deploy.sh", () => {
  it("switches web to the new tag and records it when the container is healthy", () => {
    const { status } = deploy(NEW);

    expect(status).toBe(0);
    expect(upCalls()).toEqual([
      `WEB_IMAGE_TAG=${NEW} compose --env-file test.env up -d --wait --wait-timeout 180 --remove-orphans`,
    ]);
    expect(envFile()).toContain(`WEB_IMAGE_TAG=${NEW}\n`);
    expect(envFile()).not.toContain(`WEB_IMAGE_TAG=${OLD}`);
  });

  it("keeps the other values of the env file", () => {
    deploy(NEW);

    expect(envFile()).toContain("DATABASE_URL=x\n");
    expect(envFile()).toContain("WEB_PORT=1\n");
  });

  it("rolls back to the previous tag when the new container does not become healthy", () => {
    mark("unhealthy", NEW);

    const { status, output } = deploy(NEW);

    expect(status).toBe(1);
    expect(upCalls().map((line) => line.split(" ")[0])).toEqual([
      `WEB_IMAGE_TAG=${NEW}`,
      `WEB_IMAGE_TAG=${OLD}`,
    ]);
    expect(envFile()).toContain(`WEB_IMAGE_TAG=${OLD}\n`);
    expect(output).toContain("did not become healthy");
    expect(output).toContain("rolled back");
  });

  it("prints the new container's logs before rolling back", () => {
    mark("unhealthy", NEW);

    const { output } = deploy(NEW);

    expect(output).toContain("failed to start: migration error");
    const logs = calls().findIndex((line) => line.includes(" logs "));
    const rollback = calls().findIndex(
      (line) => line.startsWith(`WEB_IMAGE_TAG=${OLD}`) && line.includes(" up ")
    );
    expect(logs).toBeLessThan(rollback);
  });

  it("rolls back when the healthy container serves another version", () => {
    mark("version", NEW, `${OLD}\n`);

    const { status, output } = deploy(NEW);

    expect(status).toBe(1);
    expect(output).toContain(`serves /api/health version '${OLD}'`);
    expect(envFile()).toContain(`WEB_IMAGE_TAG=${OLD}\n`);
  });

  it("changes nothing when the new image cannot be pulled", () => {
    mark("pull-fails", NEW);

    const { status } = deploy(NEW);

    expect(status).toBe(1);
    expect(upCalls()).toEqual([]);
    expect(envFile()).toContain(`WEB_IMAGE_TAG=${OLD}\n`);
  });

  it("reports production may be down when the rollback is not healthy either", () => {
    mark("unhealthy", NEW);
    mark("unhealthy", OLD);

    const { status, output } = deploy(NEW);

    expect(status).toBe(1);
    expect(output).toContain("production may be down");
  });

  it("skips the version check for a tag that is not a commit sha", () => {
    mark("version", "latest", "unknown\n");

    const { status } = deploy("latest");

    expect(status).toBe(0);
    expect(calls().some((line) => line.includes(" exec "))).toBe(false);
  });

  it("rolls back to latest when the env file has no tag yet", () => {
    writeFileSync(join(dir, "test.env"), "DATABASE_URL=x\n");
    mark("unhealthy", NEW);

    deploy(NEW);

    expect(upCalls().at(-1)).toContain("WEB_IMAGE_TAG=latest ");
  });
});
