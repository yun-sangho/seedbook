// 머지 큐 배포 확인(scripts/check-deploy.mjs)의 순수 로직. 테스트: apps/server/test/check-deploy/

/**
 * 배포 워크플로와 그 `on.push.paths`, 배포가 끝난 뒤 운영에서 버전을 확인할 주소. 워크플로 파일의 paths 와 같아야
 * 한다 (check-deploy-lib.test.ts 가 워크플로 파일을 읽어 비교한다).
 * - deploy-server.yml: 서버 컨테이너 web — 예전 stock-crawler 의 수집·알림·마이그레이션도 서버가 한다.
 * - deploy-site.yml: 소개 사이트 정적 파일 — 운영 Caddy 가 준다 (`deploy/caddy/seedbook.caddy`).
 * `versionPath`: 운영 주소 아래에서 `{ version: <커밋 sha> }` 를 주는 곳 (scripts/check-deploy.mjs).
 */
export const DEPLOY_WORKFLOWS = [
  {
    file: "deploy-server.yml",
    versionPath: "/api/health",
    paths: [
      // 서버(Hono, apps/server/Dockerfile): API·인증·아이콘·sw.js·앱 경로 redirect·스케줄러. 서비스 이름은 web 그대로다.
      "apps/server/**",
      // 앱 화면 코드(apps/mobile)·스타일(packages/tailwind-config)은 넣지 않는다 — 서버는 앱 코드를 import 하지 않는다
      // (biome.json noRestrictedImports). 앱 화면만 바뀌면 서버를 배포하지 않는다.
      // 서버가 듣기 전에 적용하는 DB 마이그레이션 (이미지에 담는다).
      "packages/database/migrations/**",
      // 공통: DB 클라이언트·스키마·수집 로직, 공용 순수 로직, 의존성 설치에 영향을 주는 루트 파일, compose,
      // 서버 배포 스크립트, 배포 워크플로.
      // packages/database 의 seed-data·scripts(시드·캡처·dev 마이그레이션) 는 dev 전용이라 넣지 않는다.
      "packages/database/src/**",
      "packages/database/package.json",
      "packages/database/tsconfig.json",
      "packages/domain/src/**",
      "packages/domain/package.json",
      "packages/typescript-config/**",
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      ".npmrc",
      ".dockerignore",
      "docker-compose.yml",
      "deploy/deploy.sh",
      ".github/workflows/deploy-server.yml",
      // 운영 호스트 ssh 설정 (호스트 키 고정) — 배포 job 이 쓴다.
      ".github/actions/deploy-ssh/**",
      // 문서(폴더별 AGENTS.md·CLAUDE.md 등)는 빼고 — 이미지에 담지 않는다 (.dockerignore `**/*.md`). 빼는 패턴은 맨 뒤에.
      "!**/*.md",
    ],
  },
  {
    file: "deploy-site.yml",
    versionPath: "/_site/version.json",
    paths: [
      // 소개 사이트(Vite, 미리 그린 정적 파일).
      "apps/site/**",
      // 사이트가 `@mobile/*` 로 가져다 쓰는 앱 모듈(사이트 빌드에 들어가는 것만 — 사이트 CSS 의 Tailwind @source 와 같은 범위,
      // site-build-paths.test.ts 가 확인)·스타일, 공용 순수 로직.
      "apps/mobile/src/*.css",
      "apps/mobile/src/components/legal-*",
      "apps/mobile/src/features/garden/**",
      "apps/mobile/src/lib/api-client.ts",
      "apps/mobile/src/lib/art-colors.ts",
      "apps/mobile/src/lib/device-storage.ts",
      "apps/mobile/src/lib/legal-documents.ts",
      "apps/mobile/src/lib/live-copy.ts",
      "apps/mobile/src/lib/utils.ts",
      "apps/mobile/src/lib/legal/**",
      "apps/mobile/src/lib/native/**",
      "apps/mobile/src/lib/sync/v2/records.ts",
      "apps/mobile/src/lib/sync/v2/device-record-store.ts",
      "apps/mobile/src/seed-design/**",
      "apps/mobile/package.json",
      "packages/tailwind-config/**",
      "packages/domain/src/**",
      "packages/domain/package.json",
      "packages/typescript-config/**",
      // 의존성 설치에 영향을 주는 루트 파일, 호스트 배포 스크립트, 배포 워크플로.
      "package.json",
      "pnpm-lock.yaml",
      "pnpm-workspace.yaml",
      ".npmrc",
      "deploy/deploy-site.sh",
      ".github/workflows/deploy-site.yml",
      // 운영 호스트 ssh 설정 (호스트 키 고정) — 배포 job 이 쓴다.
      ".github/actions/deploy-ssh/**",
      // 문서·테스트는 빌드에 들어가지 않는다.
      "!**/*.md",
      "!**/*.test.ts",
      "!**/*.test.tsx",
    ],
  },
];

/**
 * GitHub `paths` 필터 중 이 레포가 쓰는 모양만: `dir/**` (그 아래 전부), `**` + `/` 로 시작 (어느 폴더
 * 깊이든, 루트 포함), `*` (`/` 를 넘지 않음), 나머지는 정확히 일치.
 * @param {string} file
 * @param {string} pattern
 */
export function matchesPath(file, pattern) {
  if (pattern.startsWith("**/")) {
    const rest = pattern.slice(3);
    const parts = file.split("/");
    return parts.some((_, i) => matchesPath(parts.slice(i).join("/"), rest));
  }
  if (pattern.endsWith("/**")) return file.startsWith(pattern.slice(0, -2));
  if (!pattern.includes("*")) return file === pattern;
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*");
  return new RegExp(`^${escaped}$`).test(file);
}

/**
 * GitHub 처럼 패턴을 차례로 보고 마지막으로 맞은 패턴이 이긴다 — `!` 로 시작하면 뺀다.
 * @param {string} file
 * @param {string[]} paths
 */
export function pathsInclude(file, paths) {
  let included = false;
  for (const pattern of paths) {
    const negated = pattern.startsWith("!");
    if (matchesPath(file, negated ? pattern.slice(1) : pattern)) included = !negated;
  }
  return included;
}

/**
 * 머지 커밋에서 바뀐 파일로, push run 이 생겨야 하는 배포 워크플로 파일 이름들.
 * 빈 배열이면 배포할 것이 없다 (문서·dev 전용 파일만 바뀜).
 * @param {string[]} changedFiles
 * @returns {string[]}
 */
export function expectedWorkflows(changedFiles) {
  return DEPLOY_WORKFLOWS.filter(({ paths }) =>
    changedFiles.some((file) => pathsInclude(file, paths))
  ).map(({ file }) => file);
}

/**
 * 머지 커밋의 배포 run 을 고른다. main push 로 시작된 run 만 보고
 * (수동 Run workflow 는 제외), 여러 개면 가장 최근 것.
 * @template {{ headSha: string, event: string, createdAt: string }} Run
 * @param {Run[]} runs
 * @param {string} sha
 * @returns {Run | null}
 */
export function findDeployRun(runs, sha) {
  const candidates = runs
    .filter((r) => r.headSha === sha && r.event === "push")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return candidates[0] ?? null;
}

/**
 * 대기 중에 다음 push 로 취소된 run 을 이어받은 run — 같은 워크플로에서 그 뒤에 생긴 push run 중
 * 가장 오래된 것. 다음 run 이 최신 코드로 서비스 전체를 빌드하므로 그 결과가 곧 이 커밋의 배포다.
 * @template {{ databaseId: number, event: string, createdAt: string }} Run
 * @param {Run[]} runs 같은 워크플로의 main push run 들
 * @param {Run} cancelled
 * @returns {Run | null}
 */
export function successorRun(runs, cancelled) {
  const later = runs
    .filter((r) => r.event === "push" && r.createdAt > cancelled.createdAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return later[0] ?? null;
}

/**
 * `gh run list --workflow <file>` 의 실패가 "그 파일이 아직 기본 브랜치에 등록되지 않음"(404) 인지. 워크플로 파일을
 * 새로 더하거나 이름을 바꾼 머지 직후에 잠깐 그렇다 — run 이 아직 없는 것(`missing`)처럼 기다린다.
 * @param {string} stderr
 */
export function isWorkflowNotOnMainYet(stderr) {
  return /HTTP 404: workflow \S+ not found on the default branch/.test(stderr);
}

/**
 * @param {{ status: string, conclusion: string } | null} run
 * @returns {"missing" | "pending" | "success" | "cancelled" | "failure"}
 */
export function runVerdict(run) {
  if (!run) return "missing";
  if (run.status !== "completed") return "pending";
  if (run.conclusion === "success") return "success";
  return run.conclusion === "cancelled" ? "cancelled" : "failure";
}

const OK_CONCLUSIONS = new Set(["success", "skipped", "neutral"]);

/**
 * 실패한 run 의 job 에서 실패한 step 을 "job / step" 으로. 실패한 step 이 없는
 * 실패 job(취소 등)은 "job (conclusion)".
 * @param {Array<{ name: string, conclusion: string, steps?: Array<{ name: string, conclusion: string }> }>} jobs
 */
export function failedStepNames(jobs) {
  return jobs.flatMap((job) => {
    if (OK_CONCLUSIONS.has(job.conclusion)) return [];
    const steps = (job.steps ?? []).filter((step) => step.conclusion === "failure");
    if (steps.length === 0) return [`${job.name} (${job.conclusion})`];
    return steps.map((step) => `${job.name} / ${step.name}`);
  });
}

/**
 * 운영 버전 주소(`versionPath` — 서버 `/api/health`, 사이트 `/_site/version.json`)의 version(커밋 sha)이 머지 커밋을
 * 담고 있는지. 같은 sha 이거나, 머지 커밋보다
 * 뒤의 main 커밋이면 된다 — 대기 중에 취소된 run 을 다음 run 이 이어받거나, 확인하는 사이 다음 배포가 끝난 경우.
 * @param {string} sha 머지 커밋
 * @param {string | null | undefined} version `/api/health` 의 version
 * @param {string | null | undefined} compareStatus GitHub compare `{sha}...{version}` 의 status (version 이 sha 와 다를 때만)
 */
export function versionIncludes(sha, version, compareStatus) {
  if (!version) return false;
  if (version === sha) return true;
  return compareStatus === "ahead" || compareStatus === "identical";
}

/** 서버를 배포하는 워크플로 — 서버 먼저 확인이 그 paths 로 "그 사이 서버가 바뀌었는지" 본다. */
const SERVER_WORKFLOW = "deploy-server.yml";

/**
 * 바뀐 파일 중 서버 배포 워크플로(`deploy-server.yml`)의 push paths 에 걸리는 것 — GitHub 와 같은 규칙
 * (`pathsInclude`: 마지막에 맞은 패턴이 이기고 `!` 는 뺀다).
 * @param {string[]} changedFiles
 */
export function serverDeployFiles(changedFiles) {
  const server = DEPLOY_WORKFLOWS.find(({ file }) => file === SERVER_WORKFLOW);
  if (!server) throw new Error(`${SERVER_WORKFLOW} missing from DEPLOY_WORKFLOWS`);
  return changedFiles.filter((file) => pathsInclude(file, server.paths));
}

/**
 * 운영이 릴리스 커밋보다 뒤(compare `behind`)여도, 그 사이 바뀐 파일이 서버 배포 paths 에 하나도 걸리지 않으면
 * 운영 서버 코드는 릴리스 커밋과 같다 (앱만 바꾼 PR 은 deploy-server.yml 이 돌지 않아 운영이 main 보다 뒤에 남는다).
 * @param {{ files: string[], truncated: boolean } | null | undefined} changedFiles 운영 커밋..릴리스 커밋 사이 바뀐 파일
 * @returns {{ same: true, count: number } | { same: false, reason: string }}
 */
function serverUnchangedSince(changedFiles) {
  if (!changedFiles) return { same: false, reason: "could not list the files changed in between" };
  if (changedFiles.truncated) {
    return { same: false, reason: "the list of files changed in between was truncated" };
  }
  const serverFiles = serverDeployFiles(changedFiles.files);
  if (serverFiles.length === 0) return { same: true, count: changedFiles.files.length };
  const shown = serverFiles.slice(0, 5).join(", ");
  const more = serverFiles.length > 5 ? ` and ${serverFiles.length - 5} more` : "";
  return { same: false, reason: `server files changed in between: ${shown}${more}` };
}

/**
 * 앱 릴리스(OTA 번들 publish·스토어 릴리스) 앞 "서버 먼저" 확인 — 운영 서버(`/api/health` 의 version)가 릴리스할
 * 커밋을 이미 담고 있는지 (scripts/check-server-first.mjs). 담고 있지 않으면 그 번들이 부르는 API 가 운영에 없을
 * 수 있다. 운영이 뒤(`behind`)라도 그 사이 바뀐 파일이 서버 배포 paths 에 걸리지 않으면 통과 — 앱만 바뀐 커밋은
 * 서버를 배포하지 않으니 운영 서버 코드가 같다. 갈라졌거나(`diverged`) 바뀐 파일 목록이 잘렸으면 실패.
 * `skip` 이면 막지 않고 경고만 남긴다 (급할 때 워크플로 입력 skip_server_check).
 * @param {{ sha: string, version: string | null | undefined, compareStatus: string | null | undefined,
 *   changedFiles?: { files: string[], truncated: boolean } | null,
 *   error?: string | null, skip: boolean }} input `error`: health 를 못 받았을 때 그 이유.
 *   `changedFiles`: compareStatus 가 behind 일 때 운영 커밋..릴리스 커밋 사이 바뀐 파일
 * @returns {{ level: "ok" | "warning" | "error", message: string }}
 */
export function serverFirstVerdict({ sha, version, compareStatus, changedFiles, error, skip }) {
  if (versionIncludes(sha, version, compareStatus)) {
    return { level: "ok", message: `production serves ${version}, which includes ${sha}` };
  }
  const unchanged =
    version && compareStatus === "behind" ? serverUnchangedSince(changedFiles) : null;
  if (unchanged?.same) {
    return {
      level: "ok",
      message: `production serves ${version}, behind ${sha}, but none of the ${unchanged.count} files changed in between match ${SERVER_WORKFLOW} paths — the server code is the same`,
    };
  }
  const reason =
    error ??
    (version
      ? `production serves ${version}, which does not include ${sha} (compare: ${compareStatus ?? "unknown"}${unchanged ? `; ${unchanged.reason}` : ""})`
      : "production /api/health has no version");
  if (skip) return { level: "warning", message: `${reason} — skipped by skip_server_check` };
  return {
    level: "error",
    message: `${reason} — deploy the server first (merge to main and wait for deploy-server.yml), or rerun with skip_server_check`,
  };
}
