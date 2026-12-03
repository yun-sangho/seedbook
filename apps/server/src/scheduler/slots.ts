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

/** 평일(월~금, KST)인지. 평일 작업(`days` 기본)은 평일에만 돈다. */
export function isKstWeekday(now: Date): boolean {
  const day = kstDayOfWeek(now);
  return day !== 0 && day !== 6;
}

/** `job_run.slot` — 그 날(KST)의 그 시각. 예: `2026-12-01 16:30`. */
export function slotKey(now: Date, at: string): string {
  return `${kstDateString(now)} ${at}`;
}

/** 작업이 도는 날 — 평일(기본) 또는 매일. */
export type JobDays = "weekdays" | "daily";

/** 작업이 도는 때 — KST `HH:MM` 과 도는 날. */
export interface JobTime {
  at: string;
  days?: JobDays;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** `slotKey` 의 KST 날짜 `YYYY-MM-DD` — 작업이 기록할 날이다 (다시 돌기가 자정을 넘겨도 그 시간대의 날). */
export function slotDate(slot: string): string {
  return slot.slice(0, 10);
}

/** 그 순간(KST)이 작업이 도는 날인지. */
function runsOn(job: JobTime, now: Date): boolean {
  return job.days === "daily" || isKstWeekday(now);
}

/** 작업 시각에 도는 node-cron 식 — 평일 또는 매일 (시간대는 `SCHEDULER_TIMEZONE`). */
export function jobCron(job: JobTime): string {
  const match = CLOCK.exec(job.at);
  if (!match) throw new Error(`job time must be HH:MM: ${job.at}`);
  return `${Number(match[2])} ${Number(match[1])} * * ${job.days === "daily" ? "*" : "1-5"}`;
}

/** 오늘(KST) 이미 시각이 지난 작업 — 이른 순. 평일 작업은 주말이면 없다. */
export function dueToday<T extends JobTime>(jobs: readonly T[], now: Date): T[] {
  const clock = kstClock(now);
  return jobs
    .filter((job) => runsOn(job, now) && job.at <= clock)
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * 끝나 있어야 할 시간대 — 오늘 시각이 지난 것(`dueToday`)에 더해, 매일 작업은 어제 시간대도. 늦은 밤 작업(23:59)은
 * 그 시각에 서버가 꺼져 있으면 오늘 안에 이어 돌 틈이 없어 다음 날 이어 돈다. 어제 것이 먼저, 그다음 이른 순.
 */
export function dueSlots<T extends JobTime>(
  jobs: readonly T[],
  now: Date
): Array<{ job: T; slot: string }> {
  const yesterday = new Date(now.getTime() - DAY_MS);
  const previous = jobs
    .filter((job) => job.days === "daily")
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((job) => ({ job, slot: slotKey(yesterday, job.at) }));
  const today = dueToday(jobs, now).map((job) => ({ job, slot: slotKey(now, job.at) }));
  return [...previous, ...today];
}
