import { type CopyIssue, lintCopy } from "@seedbook/copy/rules";
import type { AppPage, ReviewStatus, StudioEntry } from "@seedbook/copy/studio";
import { checkCopyEdit } from "@seedbook/domain/copy-runtime";
import { matchesVisibleText } from "./visible-match";

/** 목록 거르기·고치는 문구 미리 검사 (화면용 순수 함수). 저장할 때는 서버가 같은 검사를 다시 한다. */

export type ShowFilter = "all" | "edited" | "issues";

export interface EntryFilter {
  query: string;
  /** 구역 또는 "all". */
  section: string;
  /** 화면 id 또는 "all". */
  page: string;
  show: ShowFilter;
  review: ReviewStatus | "all";
}

export const NO_FILTER: EntryFilter = {
  query: "",
  section: "all",
  page: "all",
  show: "all",
  review: "all",
};

/** 커밋한 문구와 다르게 고쳐져 있는가 (새 키 포함). */
export function isEdited(entry: StudioEntry): boolean {
  return entry.committed !== entry.text;
}

/**
 * 거르고, 찾는 말이 있으면 맞는 정도 순으로 둔다: 키·문구에 그대로 있는 것 → 화면 이름 → 앱에 보이는 글자(채운
 * 값·띄어쓰기가 달라도, `visible-match.ts`).
 */
export function filterEntries(entries: readonly StudioEntry[], filter: EntryFilter): StudioEntry[] {
  const query = filter.query.trim().toLowerCase();
  const ranked: { entry: StudioEntry; rank: number }[] = [];
  for (const entry of entries) {
    if (filter.section !== "all" && entry.section !== filter.section) continue;
    if (filter.page !== "all" && !entry.pages.some((page) => page.id === filter.page)) continue;
    if (filter.review !== "all" && entry.review !== filter.review) continue;
    if (filter.show === "edited" && !isEdited(entry)) continue;
    if (filter.show === "issues" && entry.issues.length === 0) continue;
    const rank = query ? queryRank(entry, query) : 0;
    if (rank !== null) ranked.push({ entry, rank });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);
}

/** 찾는 말과 맞는 정도 (작을수록 먼저). 안 맞으면 null. */
function queryRank(entry: StudioEntry, query: string): number | null {
  if (entry.key.includes(query) || entry.text.toLowerCase().includes(query)) return 0;
  if (
    entry.pages.some(
      (page) => page.title.toLowerCase().includes(query) || page.path?.includes(query)
    )
  ) {
    return 1;
  }
  return matchesVisibleText(entry.text, query) ? 2 : null;
}

export function sectionsOf(entries: readonly StudioEntry[]): { section: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry.section, (counts.get(entry.section) ?? 0) + 1);
  return [...counts].map(([section, count]) => ({ section, count }));
}

/** 문구가 보이는 화면과 그 화면의 문구 수 — 앱 주소 순(주소 없는 것은 뒤). */
export function pagesOf(entries: readonly StudioEntry[]): { page: AppPage; count: number }[] {
  const byId = new Map<string, { page: AppPage; count: number }>();
  for (const entry of entries) {
    for (const page of entry.pages) {
      const found = byId.get(page.id) ?? { page, count: 0 };
      found.count += 1;
      byId.set(page.id, found);
    }
  }
  return [...byId.values()].sort((a, b) => {
    if (a.page.path === null || b.page.path === null) return a.page.path === null ? 1 : -1;
    return a.page.path.localeCompare(b.page.path);
  });
}

export interface DraftCheck {
  /** 저장을 막는 것 (매개변수·문법, 문구 규칙 error). */
  errors: string[];
  warnings: CopyIssue[];
}

export function checkDraft(key: string, current: string, draft: string): DraftCheck {
  const errors: string[] = [];
  const syntax = checkCopyEdit(current, draft);
  if (syntax) errors.push(syntax);
  const issues = lintCopy({ [key]: draft });
  for (const issue of issues) if (issue.severity === "error") errors.push(issue.message);
  return { errors, warnings: issues.filter((issue) => issue.severity === "warning") };
}
