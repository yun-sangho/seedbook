import type { RebalancingSession } from "../types/types";

export interface CompletedMonthGroup {
  year: number;
  /** 1~12 */
  month: number;
  sessions: RebalancingSession[];
}

/** 완료한 달(기기 시간대)로 묶는다. 순서는 받은 그대로 (최근 것부터 정렬해 넘긴다). */
export function groupCompletedByMonth(sessions: RebalancingSession[]): CompletedMonthGroup[] {
  const groups: CompletedMonthGroup[] = [];
  for (const session of sessions) {
    const date = new Date(session.completedAt ?? session.startedAt);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const last = groups.at(-1);
    if (last && last.year === year && last.month === month) last.sessions.push(session);
    else groups.push({ year, month, sessions: [session] });
  }
  return groups;
}
