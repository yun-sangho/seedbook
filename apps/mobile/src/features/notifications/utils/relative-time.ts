const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const KST_OFFSET_MS = 9 * HOUR_MS;
/** 이보다 오래되면 날짜로 보인다. */
const RELATIVE_DAYS = 7;

/** 알림함의 보낸 시각 — "방금" · "45분 전" · "5시간 전" · "3일 전" · 일주일이 넘으면 "11월 21일" (KST). */
export function relativeTimeLabel(iso: string, now: Date): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "";
  const elapsed = Math.max(0, now.getTime() - time);
  if (elapsed < MINUTE_MS) return "방금";
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)}분 전`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)}시간 전`;
  const days = Math.floor(elapsed / DAY_MS);
  if (days < RELATIVE_DAYS) return `${days}일 전`;
  const kst = new Date(time + KST_OFFSET_MS);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}
