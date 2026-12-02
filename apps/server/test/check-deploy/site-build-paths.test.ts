// 소개 사이트 배포(deploy-site.yml)가 사이트 빌드에 들어가는 파일이 바뀔 때 빠짐없이 도는지.
// 사이트는 앱 모듈 일부만 가져다 쓰므로 paths 는 apps/mobile/src 전체가 아니라 그 모듈들이다. 사이트가 앱 모듈을
// 새로 가져오면 여기서 실패한다 — deploy-site.yml paths·scripts/check-deploy-lib.mjs DEPLOY_WORKFLOWS 와
// 사이트 CSS 의 Tailwind @source(apps/site/src/globals.css) 에 그 모듈을 더한다.
import { readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { build, type Plugin } from "vite";
import { beforeAll, describe, expect, it } from "vitest";
import {
  DEPLOY_WORKFLOWS,
  matchesPath,
  pathsInclude,
} from "../../../../scripts/check-deploy-lib.mjs";

const REPO = resolve(__dirname, "../../../..");
const SITE = resolve(REPO, "apps/site");
const SITE_CSS = resolve(SITE, "src/globals.css");

/** 사이트 빌드(브라우저 번들·미리 그리기용 SSR 번들)에 들어가는 레포 파일 (node_modules 밖, 레포 기준 경로). */
async function siteBuildFiles(): Promise<string[]> {
  const ids = new Set<string>();
  const collect: Plugin = {
    name: "collect-site-modules",
    generateBundle() {
      for (const id of this.getModuleIds()) ids.add(id.split("?")[0] ?? id);
    },
  };
  for (const ssr of [false, "src/entry-server.tsx"] as const) {
    await build({
      root: SITE,
      configFile: resolve(SITE, "vite.config.ts"),
      logLevel: "silent",
      plugins: [collect],
      build: { write: false, ssr },
    });
  }
  return [...ids]
    .filter((id) => id.startsWith(`${REPO}/`) && !id.includes("/node_modules/"))
    .map((id) => relative(REPO, id))
    .sort();
}

/** globals.css 의 `@source "…"` 를 레포 기준 패턴으로 (폴더는 그 아래 전부). */
function tailwindSources(): string[] {
  const css = readFileSync(SITE_CSS, "utf8");
  return [...css.matchAll(/^@source "([^"]+)";/gm)].map(([, source]) => {
    const absolute = resolve(SITE_CSS, "..", source ?? "");
    const pattern = relative(REPO, absolute);
    if (!pattern.includes("*") && statSync(absolute).isDirectory()) return `${pattern}/**`;
    return pattern;
  });
}

const sitePaths = DEPLOY_WORKFLOWS.find(({ file }) => file === "deploy-site.yml")?.paths ?? [];

describe("site build ⊂ deploy-site paths", () => {
  let files: string[] = [];

  beforeAll(async () => {
    files = await siteBuildFiles();
  }, 120_000);

  it("finds the app modules the site imports", () => {
    expect(files).toContain("apps/mobile/src/seed-design/ui/callout.tsx");
    expect(files).toContain("apps/site/src/entry-server.tsx");
  });

  it("deploys the site when any file in its build changes", () => {
    const missing = files.filter((file) => !pathsInclude(file, sitePaths));
    expect(missing, "deploy-site.yml paths·DEPLOY_WORKFLOWS 에 더한다").toEqual([]);
  });

  it("lets Tailwind scan every app module in the site build", () => {
    const sources = tailwindSources();
    const missing = files
      .filter((file) => file.startsWith("apps/mobile/src/") && !file.endsWith(".css"))
      .filter((file) => !sources.some((source) => matchesPath(file, source)));
    expect(missing, "apps/site/src/globals.css 의 @source 에 더한다").toEqual([]);
  });
});
