import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// deploy/deploy-site.sh (운영 호스트의 소개 사이트 교체·롤백) 흐름을 임시 폴더로 본다.
// flock 은 macOS 에 없어 그냥 지나가는 가짜를 PATH 에 둔다 (운영 Ubuntu 에는 있다).

const SCRIPT = resolve(__dirname, "../../../../deploy/deploy-site.sh");
const SHA_A = "a".repeat(40);
const SHA_B = "b".repeat(40);
const PAGES = ["index.html", "terms.html", "privacy.html", "404.html"];

let dir: string;
let siteRoot: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "deploy-site-"));
  siteRoot = join(dir, "srv");
  mkdirSync(siteRoot);
  const bin = join(dir, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "flock"), "#!/usr/bin/env bash\nexit 0\n");
  chmodSync(join(bin, "flock"), 0o755);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** 사이트 빌드 결과(apps/site/dist)를 흉내 낸 tar.gz. */
function archive(label: string, files = PAGES): string {
  const dist = join(dir, `dist-${label}`);
  mkdirSync(join(dist, "assets"), { recursive: true });
  for (const file of files) writeFileSync(join(dist, file), `<p>${label} ${file}</p>`);
  writeFileSync(join(dist, "assets", `index-${label}.js`), "void 0");
  const path = join(dir, `site-${label}.tgz`);
  spawnSync("tar", ["-czf", path, "-C", dist, "."]);
  return path;
}

function run(...args: string[]) {
  const result = spawnSync("bash", [SCRIPT, ...args], {
    encoding: "utf8",
    env: {
      PATH: `${join(dir, "bin")}:/usr/bin:/bin`,
      SITE_ROOT: siteRoot,
      SITE_KEEP: "2",
    },
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

const current = () => readlinkSync(join(siteRoot, "current"));
const served = (file: string) => readFileSync(join(siteRoot, "current", "_site", file), "utf8");
const releases = () => readdirSync(join(siteRoot, "releases")).filter((n) => !n.startsWith("."));

/** 릴리스 이름은 초 단위 시각으로 시작한다 — 같은 초에 두 번 올리지 않게 기다린다. */
function nextSecond() {
  const start = Math.floor(Date.now() / 1000);
  while (Math.floor(Date.now() / 1000) === start) {
    // 바쁜 대기 (1초 안)
  }
}

describe("deploy-site.sh", () => {
  it("unpacks the build under current/_site with the version file", () => {
    const { status } = run(archive("a"), SHA_A);

    expect(status).toBe(0);
    expect(current()).toMatch(/^releases\/\d{8}T\d{6}Z-aaaaaaaaaaaa$/);
    expect(served("index.html")).toBe("<p>a index.html</p>");
    expect(JSON.parse(served("version.json"))).toEqual({ version: SHA_A });
  });

  it("switches current to the new release", () => {
    run(archive("a"), SHA_A);
    nextSecond();

    run(archive("b"), SHA_B);

    expect(served("terms.html")).toBe("<p>b terms.html</p>");
    expect(JSON.parse(served("version.json"))).toEqual({ version: SHA_B });
  });

  it("refuses a build missing a page and leaves current alone", () => {
    run(archive("a"), SHA_A);
    const before = current();

    const { status, output } = run(archive("b", ["index.html", "terms.html"]), SHA_B);

    expect(status).toBe(1);
    expect(output).toContain("has no privacy.html");
    expect(current()).toBe(before);
    expect(releases()).toHaveLength(1);
  });

  it("keeps only the latest releases", () => {
    for (const label of ["a", "b", "c"]) {
      run(archive(label), label.repeat(40));
      nextSecond();
    }

    expect(releases()).toHaveLength(2);
    expect(releases().some((name) => name.endsWith("aaaaaaaaaaaa"))).toBe(false);
  });

  it("rolls back to the previous release", () => {
    run(archive("a"), SHA_A);
    nextSecond();
    run(archive("b"), SHA_B);

    const { status } = run("rollback");

    expect(status).toBe(0);
    expect(JSON.parse(served("version.json"))).toEqual({ version: SHA_A });
  });

  it("rolls back to a named release", () => {
    run(archive("a"), SHA_A);
    const first = current().replace("releases/", "");
    nextSecond();
    run(archive("b"), SHA_B);

    expect(run("rollback", first).status).toBe(0);
    expect(current()).toBe(`releases/${first}`);
  });

  it("refuses a rollback with nothing before current", () => {
    run(archive("a"), SHA_A);

    const { status, output } = run("rollback");

    expect(status).toBe(1);
    expect(output).toContain("no release to roll back to");
    expect(existsSync(join(siteRoot, "current"))).toBe(true);
  });
});
