// 생성 파일 — 고치지 않는다. 원본은 packages/copy/messages/ko.json,
// `pnpm --filter @seedbook/copy generate` 로 다시 만든다 (packages/copy/scripts/catalog.ts).
// database(CJS)·stock-crawler 가 node 로 바로 읽으므로 다른 모듈을 import 하지 않는다.

/** 반복 안 함 */
export const notify_repeat_once = (): string => "반복 안 함";

/** 매일 */
export const notify_repeat_daily = (): string => "매일";

/** {days}일마다 */
export const notify_repeat_every_days = (inputs: { days: string | number }): string => `${inputs.days}일마다`;
