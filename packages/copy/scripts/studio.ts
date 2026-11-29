import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { join, relative } from "node:path";
import { type CopyVariableKind, checkCopyEdit, copyVariables } from "@seedbook/domain/copy-runtime";
import { type CopyIssue, keySection, lintCopy } from "../src/rules";
import { type AppPage, createScreenResolver } from "./screens";

/**
 * 문구 검수 앱(apps/copy-studio)의 서버 쪽 — dev 에서만 돈다 (검수 앱의 Vite dev 서버 미들웨어가 부른다).
 * 원본은 레포 카탈로그 `packages/copy/messages/ko.json` 이고, 저장하면 그 파일을 고친 뒤 생성 파일을 다시 만든다
 * (`catalog.ts`). 그래서 고친 내용은 git diff 로 남고, 커밋·PR 은 사람이 한다. 이력·되돌리기는 git 기준이다.
 *
 * 검수 상태: `review.json` (키 → 확인한 문구). 확인한 뒤 문구가 바뀌면(코드에서든 검수 앱에서든) 다시 "검수 전" 이다.
 * 검수 앱에서 저장한 문구는 확인한 것으로 본다. 화면: 사용처를 앱 화면으로 바꾼다 (`screens.ts`).
 *
 * 저장 검사: 문법·매개변수(`checkCopyEdit` — 생성된 `m.<키>()` 의 타입이 바뀌지 않게 지금 문구와 매개변수가 같아야
 * 한다)와 문구 규칙(`src/rules.ts` 의 error). warning 은 저장을 막지 않고 보여만 준다.
 */

export const CATALOG_PATH = "packages/copy/messages/ko.json";
export const REVIEW_PATH = "packages/copy/review.json";

export type { AppPage };

export interface Usage {
  /** 레포 기준 경로. */
  file: string;
  line: number;
  /** 이 줄이 보이는 앱 화면 (`screens.ts`). */
  pages: AppPage[];
}

export type ReviewStatus = "approved" | "pending";

export interface StudioEntry {
  key: string;
  section: string;
  /** 지금 카탈로그(작업 트리)의 문구. */
  text: string;
  /** 마지막 커밋(HEAD)의 문구. 새 키면 null. */
  committed: string | null;
  variables: Record<string, CopyVariableKind>;
  issues: CopyIssue[];
  /** 코드에서 `m.<키>(` 를 쓰는 곳. */
  usages: Usage[];
  /** 쓰는 곳들의 화면 (겹친 것 없이). */
  pages: AppPage[];
  /** 지금 문구를 확인했는가. */
  review: ReviewStatus;
}

export type SaveResult = { ok: true; entry: StudioEntry } | { ok: false; problems: string[] };

type Review = Record<string, string>;

export interface HistoryItem {
  /** 커밋 sha. 아직 커밋하지 않은 지금 문구면 null. */
  commit: string | null;
  date: string | null;
  subject: string | null;
  text: string;
}

export interface CopyStudioOptions {
  repoRoot: string;
  /** 사용처를 찾을 폴더 (레포 기준). */
  scanRoots: readonly string[];
  /** 카탈로그를 쓴 뒤 생성 파일을 다시 만든다. */
  regenerate: () => void;
  /** 이력을 볼 커밋 수. */
  historyDepth?: number;
  /** `파일:줄` → 화면. 없으면 레포의 앱 코드로 찾는다 (`screens.ts`). */
  pagesFor?: (file: string, line: number) => AppPage[];
}

type Catalog = Record<string, string>;

const SOURCE_FILE = /\.(ts|tsx)$/;
const SKIPPED_FILE = /\.test\.tsx?$|\.generated\.ts$/;

export function createCopyStudio({
  repoRoot,
  scanRoots,
  regenerate,
  historyDepth = 50,
  pagesFor,
}: CopyStudioOptions) {
  const catalogFile = join(repoRoot, CATALOG_PATH);
  const reviewFile = join(repoRoot, REVIEW_PATH);

  const readReview = (): Review =>
    fs.existsSync(reviewFile) ? (JSON.parse(fs.readFileSync(reviewFile, "utf8")) as Review) : {};

  /** 카탈로그 순서로, 카탈로그에 없는 키는 빼고 쓴다. */
  const writeReview = (review: Review, catalog: Catalog) => {
    const ordered: Review = {};
    for (const key of Object.keys(catalog)) {
      const text = review[key];
      if (text !== undefined) ordered[key] = text;
    }
    fs.writeFileSync(reviewFile, `${JSON.stringify(ordered, null, 2)}\n`);
  };

  /** 화면을 찾는 함수 — 코드가 바뀌었을 수 있어 목록을 만들 때마다 새로 읽는다. */
  const screens = () => pagesFor ?? createScreenResolver(repoRoot).pagesFor;

  const git = (...args: string[]): string | null => {
    try {
      return execFileSync("git", args, {
        cwd: repoRoot,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        maxBuffer: 32 * 1024 * 1024,
      });
    } catch {
      return null;
    }
  };

  const readCatalog = (): Catalog => JSON.parse(fs.readFileSync(catalogFile, "utf8")) as Catalog;

  const catalogAt = (revision: string): Catalog | null => {
    const raw = git("show", `${revision}:${CATALOG_PATH}`);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as Catalog;
    } catch {
      return null;
    }
  };

  const sourceFiles = (dir: string): string[] => {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(path);
      return SOURCE_FILE.test(entry.name) && !SKIPPED_FILE.test(entry.name) ? [path] : [];
    });
  };

  /** 키 → 쓰는 곳. */
  const usageIndex = (): Map<string, Usage[]> => {
    const resolvePages = screens();
    const index = new Map<string, Usage[]>();
    for (const file of scanRoots.flatMap((root) => sourceFiles(join(repoRoot, root)))) {
      const lines = fs.readFileSync(file, "utf8").split("\n");
      lines.forEach((line, i) => {
        for (const match of line.matchAll(/\bm\.([a-z][a-z0-9_]*)\b/g)) {
          const key = match[1] ?? "";
          const list = index.get(key) ?? [];
          const path = relative(repoRoot, file);
          list.push({ file: path, line: i + 1, pages: resolvePages(path, i + 1) });
          index.set(key, list);
        }
      });
    }
    return index;
  };

  const toEntry = (
    key: string,
    text: string,
    committed: Catalog | null,
    usages: Map<string, Usage[]>,
    review: Review
  ): StudioEntry => {
    let variables: Record<string, CopyVariableKind> = {};
    try {
      variables = copyVariables(text);
    } catch {
      // 문법이 깨진 문구는 lint·저장 검사가 알린다.
    }
    return {
      key,
      section: keySection(key),
      text,
      committed: committed?.[key] ?? null,
      variables,
      issues: lintCopy({ [key]: text }),
      usages: usages.get(key) ?? [],
      pages: uniquePages((usages.get(key) ?? []).flatMap((usage) => usage.pages)),
      review: review[key] === text ? "approved" : "pending",
    };
  };

  const list = (): StudioEntry[] => {
    const catalog = readCatalog();
    const committed = catalogAt("HEAD");
    const usages = usageIndex();
    const review = readReview();
    return Object.entries(catalog)
      .filter(([key]) => key !== "$schema")
      .map(([key, text]) => toEntry(key, text, committed, usages, review));
  };

  const save = (key: string, text: string): SaveResult => {
    const catalog = readCatalog();
    const current = key === "$schema" ? undefined : catalog[key];
    if (current === undefined) return { ok: false, problems: ["모르는 키"] };
    const problems: string[] = [];
    const syntax = checkCopyEdit(current, text);
    if (syntax) problems.push(syntax);
    for (const issue of lintCopy({ [key]: text })) {
      if (issue.severity === "error") problems.push(issue.message);
    }
    if (problems.length > 0) return { ok: false, problems };
    if (text !== current) {
      catalog[key] = text;
      fs.writeFileSync(catalogFile, `${JSON.stringify(catalog, null, 2)}\n`);
      regenerate();
    }
    // 검수 앱에서 쓴 문구는 확인한 것이다.
    const review = { ...readReview(), [key]: text };
    writeReview(review, catalog);
    return { ok: true, entry: toEntry(key, text, catalogAt("HEAD"), usageIndex(), review) };
  };

  /** 지금 문구를 확인함 / 확인 취소. */
  const setReviewed = (key: string, approved: boolean): SaveResult => {
    const catalog = readCatalog();
    const text = key === "$schema" ? undefined : catalog[key];
    if (text === undefined) return { ok: false, problems: ["모르는 키"] };
    const review = readReview();
    if (approved) review[key] = text;
    else delete review[key];
    writeReview(review, catalog);
    return { ok: true, entry: toEntry(key, text, catalogAt("HEAD"), usageIndex(), review) };
  };

  /** 그 키가 가졌던 문구 — 새것부터. 문구가 바뀐 커밋만, 맨 앞은 커밋하지 않은 지금 문구 (HEAD 와 다르면). */
  const history = (key: string): HistoryItem[] => {
    const log =
      git("log", `-n${historyDepth}`, "--format=%H%x1f%aI%x1f%s", "--", CATALOG_PATH) ?? "";
    const commits = log
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [commit = "", date = "", subject = ""] = line.split("\x1f");
        return { commit, date, subject };
      })
      .reverse();
    const items: HistoryItem[] = [];
    let previous: string | undefined;
    for (const { commit, date, subject } of commits) {
      const text = catalogAt(commit)?.[key];
      if (text === undefined || text === previous) continue;
      items.push({ commit, date, subject, text });
      previous = text;
    }
    const now = readCatalog()[key];
    if (now !== undefined && now !== previous) {
      items.push({ commit: null, date: null, subject: null, text: now });
    }
    return items.reverse();
  };

  return { list, save, setReviewed, history };
}

function uniquePages(pages: AppPage[]): AppPage[] {
  const byId = new Map<string, AppPage>();
  for (const page of pages) byId.set(page.id, page);
  return [...byId.values()];
}
