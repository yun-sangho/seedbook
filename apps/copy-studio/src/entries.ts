import { type CopyIssue, lintCopy } from "@seedbook/copy/rules";
import type { StudioEntry } from "@seedbook/copy/studio";
import { checkCopyEdit } from "@seedbook/domain/copy-runtime";

/** 목록 거르기·고치는 문구 미리 검사 (화면용 순수 함수). 저장할 때는 서버가 같은 검사를 다시 한다. */

export type ShowFilter = "all" | "edited" | "issues";

export interface EntryFilter {
  query: string;
  /** 구역 또는 "all". */
  section: string;
  show: ShowFilter;
}

/** 커밋한 문구와 다르게 고쳐져 있는가 (새 키 포함). */
export function isEdited(entry: StudioEntry): boolean {
  return entry.committed !== entry.text;
}

export function filterEntries(entries: readonly StudioEntry[], filter: EntryFilter): StudioEntry[] {
  const query = filter.query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (filter.section !== "all" && entry.section !== filter.section) return false;
    if (filter.show === "edited" && !isEdited(entry)) return false;
    if (filter.show === "issues" && entry.issues.length === 0) return false;
    if (!query) return true;
    return entry.key.includes(query) || entry.text.toLowerCase().includes(query);
  });
}

export function sectionsOf(entries: readonly StudioEntry[]): { section: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) counts.set(entry.section, (counts.get(entry.section) ?? 0) + 1);
  return [...counts].map(([section, count]) => ({ section, count }));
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
