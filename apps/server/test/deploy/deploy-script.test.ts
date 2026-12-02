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
//   migrate-fails/<tag> → \`compose run … migrate\` 실패
//   images            → \`docker images\` 출력 (만든 시각 탭 태그, 줄마다)
//   rm-fails/<tag>    → \`docker image rm\` 실패
const FAKE_DOCKER = `#!/usr/bin/env bash
dir=$(dirname "$0")
echo "WEB_IMAGE_TAG=$WEB_IMAGE_TAG $*" >> "$dir/calls.log"
args=" $* "
case "$args" in
  " images "*) [ -e "$dir/images" ] && cat "$dir/images"; exit 0 ;;
  " image rm "*) tag=\${3##*:}; [ -e "$dir/rm-fails/$tag" ] && { echo "image is being used" >&2; exit 1; }; exit 0 ;;
  *" pull "*) [ -e "$dir/pull-fails/$WEB_IMAGE_TAG" ] && exit 1; exit 0 ;;
  *" run "*) [ -e "$dir/migrate-fails/$WEB_IMAGE_TAG" ] && { echo "migrate: relation already exists" >&2; exit 1; }; echo "migrate: applied"; exit 0 ;;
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
    join(bin, "migrate-fails"),
    join(bin, "rm-fails"),
  ]);
  writeFileSync(join(bin, "docker"), FAKE_DOCKER);
  chmodSync(join(bin, "docker"), 0o755);
  copyFileSync(SCRIPT, join(dir, "deploy.sh"));
  writeFileSync(join(dir, "test.env"), `DATABASE_URL=x\nWEB_IMAGE_TAG=${OLD}\nWEB_PORT=1\n`);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function mark(
  kind: "pull-fails" | "unhealthy" | "version" | "migrate-fails" | "rm-fails",
  tag: string,
  content = ""
) {
  writeFileSync(join(dir, "bin", kind, tag), content);
}

// 운영의 web 이미지 목록 — 앞이 새것. 만든 시각은 하루씩 다르게.
function localImages(tags: string[]) {
  const lines = tags.map(
    (tag, i) => `2026-11-${String(30 - i).padStart(2, "0")} 05:00:00 +0000 UTC\t${tag}`
  );
  writeFileSync(join(dir, "bin", "images"), `${lines.join("\n")}\n`);
}

const sha = (n: number) => n.toString(16).padStart(40, "c");

function deploy(tag: string, env: Record<string, string> = {}) {
  const result = spawnSync("bash", [join(dir, "deploy.sh"), tag], {
    encoding: "utf8",
    env: {
      PATH: `${join(dir, "bin")}:/usr/bin:/bin`,
      DEPLOY_ENV_FILE: "test.env",
      ...env,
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
const migrateCalls = () => calls().filter((line) => line.includes(" run "));
const removed = () =>
  calls()
    .filter((line) => line.includes(" image rm "))
    .map((line) => line.split(":").at(-1));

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
  describe("migrations before the switch", () => {
    it("applies migrations with the new image before switching the container", () => {
      const { status } = deploy(NEW);

      expect(status).toBe(0);
      expect(migrateCalls()).toEqual([
        `WEB_IMAGE_TAG=${NEW} compose --env-file test.env run --rm --no-deps -T web node apps/server/dist/cli.js migrate`,
      ]);
      const migrate = calls().findIndex((line) => line.includes(" run "));
      const pull = calls().findIndex((line) => line.includes(" pull "));
      const up = calls().findIndex((line) => line.includes(" up "));
      expect(pull).toBeLessThan(migrate);
      expect(migrate).toBeLessThan(up);
    });

    it("changes nothing when the migration fails", () => {
      mark("migrate-fails", NEW);
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4), sha(5), sha(6)]);

      const { status, output } = deploy(NEW);

      expect(status).toBe(1);
      expect(upCalls()).toEqual([]);
      expect(removed()).toEqual([]);
      expect(envFile()).toContain(`WEB_IMAGE_TAG=${OLD}\n`);
      expect(output).toContain("relation already exists");
      expect(output).toContain(`nothing changed, web stays on ${OLD}`);
    });

    it("does not migrate when the new image cannot be pulled", () => {
      mark("pull-fails", NEW);

      deploy(NEW);

      expect(migrateCalls()).toEqual([]);
    });
  });

  describe("old image cleanup", () => {
    it("keeps the newest 5 web images and removes the rest after a successful deploy", () => {
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4), sha(5), sha(6)]);

      const { status, output } = deploy(NEW);

      expect(status).toBe(0);
      expect(removed()).toEqual([sha(4), sha(5), sha(6)]);
      expect(output).toContain("removed 3 old web images");
    });

    it("removes images of the configured web repository by tag", () => {
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4)]);

      deploy(NEW);

      expect(calls()).toContain(
        `WEB_IMAGE_TAG= image rm ghcr.io/yun-sangho/seedbook/web:${sha(4)}`
      );
      expect(calls()).toContain(
        "WEB_IMAGE_TAG= images ghcr.io/yun-sangho/seedbook/web --format {{.CreatedAt}}\\t{{.Tag}}"
      );
    });

    it("never removes the running tag or the rollback target, even when they are old", () => {
      localImages([sha(1), sha(2), sha(3), sha(4), sha(5), sha(6), OLD, NEW]);

      deploy(NEW);

      expect(removed()).toEqual([sha(6)]);
    });

    it("leaves tags that are not commit shas alone", () => {
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4), "latest", "<none>"]);

      deploy(NEW);

      expect(removed()).toEqual([sha(4)]);
    });

    it("orders images by creation time, not by listing order", () => {
      writeFileSync(
        join(dir, "bin", "images"),
        [
          `2026-11-01 05:00:00 +0000 UTC\t${sha(9)}`,
          `2026-11-30 05:00:00 +0000 UTC\t${NEW}`,
          `2026-11-29 05:00:00 +0000 UTC\t${OLD}`,
          `2026-11-28 05:00:00 +0000 UTC\t${sha(1)}`,
          `2026-11-27 05:00:00 +0000 UTC\t${sha(2)}`,
          `2026-11-26 05:00:00 +0000 UTC\t${sha(3)}`,
        ].join("\n")
      );

      deploy(NEW);

      expect(removed()).toEqual([sha(9)]);
    });

    it("takes the number of images to keep from DEPLOY_KEEP_IMAGES", () => {
      localImages([NEW, OLD, sha(1), sha(2)]);

      deploy(NEW, { DEPLOY_KEEP_IMAGES: "2" });

      expect(removed()).toEqual([sha(1), sha(2)]);
    });

    it("still succeeds when an image cannot be removed", () => {
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4), sha(5)]);
      mark("rm-fails", sha(4));

      const { status, output } = deploy(NEW);

      expect(status).toBe(0);
      expect(removed()).toEqual([sha(4), sha(5)]);
      expect(output).toContain("removed 1 old web images");
      expect(envFile()).toContain(`WEB_IMAGE_TAG=${NEW}\n`);
    });

    it("does not remove images when the deploy rolls back", () => {
      mark("unhealthy", NEW);
      localImages([NEW, OLD, sha(1), sha(2), sha(3), sha(4), sha(5)]);

      deploy(NEW);

      expect(removed()).toEqual([]);
      expect(calls().some((line) => line.includes(" images "))).toBe(false);
    });
  });
});
