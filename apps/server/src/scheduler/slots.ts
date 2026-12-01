import { kstDateString, kstDayOfWeek } from "@seedbook/domain/kst";

/** 작업 시각은 모두 KST 다. */
export const SCHEDULER_TIMEZONE = "Asia/Seoul";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** `HH:MM` (24시간) 인지. */
export function isClock(value: string): boolean {
  return CLOCK.test(value);
}

/** 그 순간의 KST 시각 `HH:MM`. */
export function kstClock(now: Date): string {
  return new Date(now.getTime() + KST_OFFSET_MS).toISOString().slice(11, 16);
}

/** 평일(월~금, KST)인지. 작업은 평일에만 돈다. */
export function isKstWeekday(now: Date): boolean {
  const day = kstDayOfWeek(now);
  return day !== 0 && day !== 6;
}

/** `job_run.slot` — 그 날(KST)의 그 시각. 예: `2026-12-01 16:30`. */
export function slotKey(now: Date, at: string): string {
  return `${kstDateString(now)} ${at}`;
}

/** 평일 `HH:MM` 에 도는 node-cron 식 (시간대는 `SCHEDULER_TIMEZONE`). */
export function weekdayCron(at: string): string {
  const match = CLOCK.exec(at);
  if (!match) throw new Error(`job time must be HH:MM: ${at}`);
  return `${Number(match[2])} ${Number(match[1])} * * 1-5`;
}

/** 오늘(KST) 이미 시각이 지난 작업 — 이른 순. 주말이면 없다. */
export function dueToday<T extends { at: string }>(jobs: readonly T[], now: Date): T[] {
  if (!isKstWeekday(now)) return [];
  const clock = kstClock(now);
  return jobs.filter((job) => job.at <= clock).sort((a, b) => a.at.localeCompare(b.at));
}
