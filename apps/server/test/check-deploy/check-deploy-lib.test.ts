import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DEPLOY_WORKFLOWS,
  expectedWorkflows,
  failedStepNames,
  findDeployRun,
  isWorkflowNotOnMainYet,
  matchesPath,
  runVerdict,
  serverFirstVerdict,
  successorRun,
  versionIncludes,
} from "../../../../scripts/check-deploy-lib.mjs";

const SHA = "c973535d0719e31656e796792a7ea25044441d16";

const run = (overrides: Record<string, unknown>) => ({
  databaseId: 1,
  headSha: SHA,
  event: "push",
  status: "completed",
  conclusion: "success",
  createdAt: "2026-11-26T15:25:45Z",
  ...overrides,
});

describe("findDeployRun", () => {
  it("returns null when no run exists for the merge commit yet", () => {
    expect(findDeployRun([], SHA)).toBeNull();
  });

  it("ignores runs for other commits", () => {
    const runs = [run({ headSha: "other" })];
    expect(findDeployRun(runs, SHA)).toBeNull();
  });

  it("ignores manual workflow_dispatch runs on the same commit", () => {
    const runs = [run({ databaseId: 2, event: "workflow_dispatch" })];
    expect(findDeployRun(runs, SHA)).toBeNull();
  });

  it("picks the latest push run when the commit has several", () => {
    const runs = [
      run({ databaseId: 1, createdAt: "2026-11-26T15:00:00Z" }),
      run({ databaseId: 3, createdAt: "2026-11-26T16:00:00Z" }),
      run({ databaseId: 2, createdAt: "2026-11-26T15:30:00Z" }),
    ];
    expect(findDeployRun(runs, SHA)?.databaseId).toBe(3);
  });
});

describe("runVerdict", () => {
  it("is missing when there is no run", () => {
    expect(runVerdict(null)).toBe("missing");
  });

  it("is pending while the run is queued or in progress", () => {
    expect(runVerdict(run({ status: "in_progress", conclusion: "" }))).toBe("pending");
  });

  it("is success when the run completed successfully", () => {
    expect(runVerdict(run({}))).toBe("success");
  });

  it("is cancelled when a later push cancelled the pending run", () => {
    expect(runVerdict(run({ conclusion: "cancelled" }))).toBe("cancelled");
  });

  it("is failure when the run completed with any other conclusion", () => {
    expect(runVerdict(run({ conclusion: "failure" }))).toBe("failure");
  });
});

describe("failedStepNames", () => {
  it("lists failed steps as job / step", () => {
    const jobs = [
      {
        name: "checks / checks",
        conclusion: "failure",
        steps: [
          { name: "Lint", conclusion: "success" },
          { name: "Unit tests", conclusion: "failure" },
        ],
      },
      {
        name: "deploy",
        conclusion: "success",
        steps: [{ name: "SSH", conclusion: "success" }],
      },
    ];
    expect(failedStepNames(jobs)).toEqual(["checks / checks / Unit tests"]);
  });

  it("falls back to the job name when a failed job has no failed step", () => {
    const jobs = [{ name: "build-web", conclusion: "cancelled", steps: [] }];
    expect(failedStepNames(jobs)).toEqual(["build-web (cancelled)"]);
  });

  it("is empty when every job succeeded or was skipped", () => {
    const jobs = [
      { name: "build-web", conclusion: "skipped", steps: [] },
      { name: "deploy", conclusion: "success", steps: [] },
    ];
    expect(failedStepNames(jobs)).toEqual([]);
  });
});

describe("successorRun", () => {
  it("returns the first push run created after the cancelled one", () => {
    const cancelled = run({ databaseId: 1, createdAt: "2026-11-26T15:00:00Z" });
    const runs = [
      cancelled,
      run({ databaseId: 3, headSha: "c", createdAt: "2026-11-26T15:20:00Z" }),
      run({ databaseId: 2, headSha: "b", createdAt: "2026-11-26T15:10:00Z" }),
    ];
    expect(successorRun(runs, cancelled)?.databaseId).toBe(2);
  });

  it("returns null while no later run exists yet", () => {
    const cancelled = run({ databaseId: 1 });
    expect(successorRun([cancelled], cancelled)).toBeNull();
  });

  it("ignores later manual runs", () => {
    const cancelled = run({ databaseId: 1, createdAt: "2026-11-26T15:00:00Z" });
    const runs = [
      cancelled,
      run({ databaseId: 2, event: "workflow_dispatch", createdAt: "2026-11-26T15:10:00Z" }),
    ];
    expect(successorRun(runs, cancelled)).toBeNull();
  });
});

describe("matchesPath", () => {
  it("matches everything under a dir/** pattern", () => {
    expect(matchesPath("apps/web/app/m/page.tsx", "apps/web/**")).toBe(true);
  });

  it("does not match a sibling dir that shares the prefix", () => {
    expect(matchesPath("apps/web-old/x.ts", "apps/web/**")).toBe(false);
  });

  it("matches a single-segment wildcard", () => {
    expect(
      matchesPath(
        "packages/database/scripts/backfill-x.ts",
        "packages/database/scripts/backfill-*.ts"
      )
    ).toBe(true);
  });

  it("does not let a single-segment wildcard cross a slash", () => {
    expect(
      matchesPath(
        "packages/database/scripts/backfill-a/b.ts",
        "packages/database/scripts/backfill-*.ts"
      )
    ).toBe(false);
  });

  it("lets **/ match any folder depth, including none", () => {
    expect(matchesPath("apps/server/CLAUDE.md", "**/*.md")).toBe(true);
    expect(matchesPath("README.md", "**/*.md")).toBe(true);
    expect(matchesPath("apps/server/src/web.ts", "**/*.md")).toBe(false);
  });

  it("requires an exact match for plain paths", () => {
    expect(matchesPath("apps/web/package.json", "package.json")).toBe(false);
  });
});

describe("expectedWorkflows", () => {
  it("expects only the web deploy for server changes (the web image runs apps/server)", () => {
    expect(expectedWorkflows(["apps/server/src/web.ts"])).toEqual(["deploy-server.yml"]);
    expect(expectedWorkflows(["apps/server/Dockerfile"])).toEqual(["deploy-server.yml"]);
  });

  it("expects only the site deploy for site pages (Caddy serves the site, not the server image)", () => {
    expect(expectedWorkflows(["apps/site/src/home-page.tsx"])).toEqual(["deploy-site.yml"]);
    expect(expectedWorkflows(["deploy/deploy-site.sh"])).toEqual(["deploy-site.yml"]);
  });

  it("expects both deploys for shared logic (the server and the site import it)", () => {
    expect(expectedWorkflows(["packages/domain/src/app-routes.ts"])).toEqual([
      "deploy-server.yml",
      "deploy-site.yml",
    ]);
    expect(expectedWorkflows(["pnpm-lock.yaml"])).toEqual(["deploy-server.yml", "deploy-site.yml"]);
  });

  it("expects only the site deploy for app modules the site imports (the server does not import app code)", () => {
    expect(expectedWorkflows(["apps/mobile/src/seed-design/ui/callout.tsx"])).toEqual([
      "deploy-site.yml",
    ]);
    expect(expectedWorkflows(["apps/mobile/src/features/garden/plant-3d/rain.ts"])).toEqual([
      "deploy-site.yml",
    ]);
    expect(expectedWorkflows(["packages/tailwind-config/shared-styles.css"])).toEqual([
      "deploy-site.yml",
    ]);
  });

  it("expects no deploy for app files neither the server nor the site uses", () => {
    expect(expectedWorkflows(["apps/mobile/index.html"])).toEqual([]);
    expect(expectedWorkflows(["apps/mobile/src/lib/storage-mode.ts"])).toEqual([]);
  });

  it("expects no site deploy for tests of modules the site imports", () => {
    expect(expectedWorkflows(["apps/mobile/src/features/garden/plant-3d/rain.test.ts"])).toEqual(
      []
    );
    expect(expectedWorkflows(["apps/site/src/home-page.test.tsx"])).toEqual([]);
  });

  it("expects the web deploy for migrations (the server applies them before listening)", () => {
    expect(expectedWorkflows(["packages/database/migrations/0042_x.sql"])).toEqual([
      "deploy-server.yml",
    ]);
  });

  it("expects the web deploy for shared database source and the compose file", () => {
    expect(expectedWorkflows(["packages/database/src/schema.ts"])).toEqual(["deploy-server.yml"]);
    expect(expectedWorkflows(["docker-compose.yml"])).toEqual(["deploy-server.yml"]);
  });

  it("expects the web deploy for the server deploy script", () => {
    expect(expectedWorkflows(["deploy/deploy.sh"])).toEqual(["deploy-server.yml"]);
  });

  it("expects nothing for the Caddy example and deploy docs (applied to the server by hand)", () => {
    expect(expectedWorkflows(["deploy/caddy/seedbook.caddy", "deploy/README.md"])).toEqual([]);
  });

  it("expects nothing for dev-only database scripts", () => {
    expect(
      expectedWorkflows([
        "packages/database/scripts/migrate.ts",
        "packages/database/scripts/seed.ts",
      ])
    ).toEqual([]);
  });

  it("expects nothing for docs and dev-only seed data", () => {
    expect(expectedWorkflows(["CLAUDE.md", "packages/database/seed-data/stocks.json"])).toEqual([]);
  });

  it("expects nothing for Markdown inside deployed folders (the image leaves out **/*.md)", () => {
    expect(expectedWorkflows(["apps/server/CLAUDE.md", "apps/site/CLAUDE.md"])).toEqual([]);
    expect(expectedWorkflows(["packages/domain/src/README.md"])).toEqual([]);
  });

  it("checks each deploy at its own version address", () => {
    expect(DEPLOY_WORKFLOWS.map(({ file, versionPath }) => [file, versionPath])).toEqual([
      ["deploy-server.yml", "/api/health"],
      ["deploy-site.yml", "/_site/version.json"],
    ]);
  });

  it("still expects the web deploy when a Markdown file changes with code", () => {
    expect(expectedWorkflows(["apps/server/CLAUDE.md", "apps/server/src/web.ts"])).toEqual([
      "deploy-server.yml",
    ]);
  });
});

// 워크플로 YAML 의 on.push.paths 목록 (이 레포 워크플로 모양만 읽는 단순 파서)
function workflowPushPaths(file: string): string[] {
  const text = readFileSync(resolve(__dirname, "../../../../.github/workflows", file), "utf8");
  const lines = text.split("\n");
  const start = lines.indexOf("    paths:");
  const paths: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const match = line.match(/^ {6}- (.+)$/);
    if (!match?.[1]) break;
    paths.push(match[1].replace(/^"(.*)"$/, "$1"));
  }
  return paths;
}

describe("DEPLOY_WORKFLOWS", () => {
  it.each(DEPLOY_WORKFLOWS)("matches the push paths of $file", ({ file, paths }) => {
    expect([...paths].sort()).toEqual(workflowPushPaths(file).sort());
  });
});

describe("versionIncludes", () => {
  it("is true when production serves the merge commit", () => {
    expect(versionIncludes(SHA, SHA, null)).toBe(true);
  });

  it("is true when production serves a later main commit", () => {
    expect(versionIncludes(SHA, "later", "ahead")).toBe(true);
  });

  it("is true when GitHub compare says the commits are identical", () => {
    expect(versionIncludes(SHA, "c973535", "identical")).toBe(true);
  });

  it("is false when production still serves an earlier commit", () => {
    expect(versionIncludes(SHA, "earlier", "behind")).toBe(false);
  });

  it("is false when production serves a commit off the merge commit's history", () => {
    expect(versionIncludes(SHA, "rollback", "diverged")).toBe(false);
  });

  it("is false when the health response has no version", () => {
    expect(versionIncludes(SHA, null, null)).toBe(false);
  });
});

describe("serverFirstVerdict", () => {
  const base = { sha: SHA, version: SHA, compareStatus: null, skip: false };

  it("passes when production serves the release commit", () => {
    expect(serverFirstVerdict(base).level).toBe("ok");
  });

  it("passes when production serves a later main commit", () => {
    expect(serverFirstVerdict({ ...base, version: "later", compareStatus: "ahead" }).level).toBe(
      "ok"
    );
  });

  it("fails when production is behind the release commit", () => {
    const verdict = serverFirstVerdict({ ...base, version: "earlier", compareStatus: "behind" });
    expect(verdict.level).toBe("error");
    expect(verdict.message).toContain("deploy the server first");
  });

  it("fails when the release commit is off production's history (a branch ref)", () => {
    expect(serverFirstVerdict({ ...base, version: "main", compareStatus: "diverged" }).level).toBe(
      "error"
    );
  });

  it("fails with the fetch error when /api/health could not be read", () => {
    const verdict = serverFirstVerdict({
      ...base,
      version: null,
      error: "https://example/api/health returned 502",
    });
    expect(verdict).toEqual({
      level: "error",
      message: expect.stringContaining("returned 502"),
    });
  });

  describe("when production is behind the release commit", () => {
    const behind = { ...base, version: "earlier", compareStatus: "behind" };
    const changed = (files: string[], truncated = false) => ({ files, truncated });

    it("passes when only app files changed in between (deploy-server.yml would not run)", () => {
      const verdict = serverFirstVerdict({
        ...behind,
        changedFiles: changed(["apps/mobile/src/app/home.tsx", "apps/mobile/package.json"]),
      });
      expect(verdict.level).toBe("ok");
      expect(verdict.message).toContain("deploy-server.yml");
    });

    it("passes when only docs changed in between, even under server paths", () => {
      const verdict = serverFirstVerdict({
        ...behind,
        changedFiles: changed(["apps/server/AGENTS.md", "packages/domain/src/README.md"]),
      });
      expect(verdict.level).toBe("ok");
    });

    it("fails when any changed file in between is a server deploy path", () => {
      const verdict = serverFirstVerdict({
        ...behind,
        changedFiles: changed(["apps/mobile/src/app/home.tsx", "packages/domain/src/kst.ts"]),
      });
      expect(verdict.level).toBe("error");
      expect(verdict.message).toContain("packages/domain/src/kst.ts");
    });

    it("fails when the changed file list was truncated", () => {
      const verdict = serverFirstVerdict({
        ...behind,
        changedFiles: changed(["apps/mobile/src/app/home.tsx"], true),
      });
      expect(verdict.level).toBe("error");
      expect(verdict.message).toContain("truncated");
    });

    it("fails when the changed files could not be read", () => {
      expect(serverFirstVerdict({ ...behind, changedFiles: null }).level).toBe("error");
    });

    it("fails on diverged history even when only app files differ", () => {
      const verdict = serverFirstVerdict({
        ...base,
        version: "rollback",
        compareStatus: "diverged",
        changedFiles: changed(["apps/mobile/src/app/home.tsx"]),
      });
      expect(verdict.level).toBe("error");
    });
  });

  it("only warns when skip is set", () => {
    const verdict = serverFirstVerdict({
      ...base,
      version: "earlier",
      compareStatus: "behind",
      skip: true,
    });
    expect(verdict.level).toBe("warning");
    expect(verdict.message).toContain("skip_server_check");
  });
});

describe("isWorkflowNotOnMainYet", () => {
  it("is true for gh's 404 when the workflow file is not registered on the default branch yet", () => {
    // 워크플로 파일 이름을 바꾼 머지 직후 — 새 이름이 등록되기 전
    const stderr =
      "HTTP 404: workflow deploy-server.yml not found on the default branch (https://api.github.com/repos/o/r/actions/workflows/deploy-server.yml)\n";
    expect(isWorkflowNotOnMainYet(stderr)).toBe(true);
  });

  it("is false for other gh errors", () => {
    expect(isWorkflowNotOnMainYet("HTTP 401: Bad credentials")).toBe(false);
    expect(isWorkflowNotOnMainYet("")).toBe(false);
  });
});
