import { defineRecord } from "../define-record";
import { f } from "../fields";

/** 소원 최대 길이 (클라이언트 검사, 레코드 정의는 제한하지 않는다). */
export const WISH_MAX_LENGTH = 100;

/**
 * 이루면 하고 싶은 일 (`wish`, 표 `goal_wish`) — 목표의 하위 레코드. 적거나 고칠 때마다 한 줄이 생기고
 * (이력), 가장 최근에 적은 줄이 그 목표의 지금 소원이다. 빈 `text` 는 소원을 지운 것. 목표를 지우면 함께
 * 톰스톤된다.
 *
 * - `writtenAt`: 적은 시각. 이 레코드가 생기기 전에 적은 소원은 null 일 수 있다 (적은 때를 모름).
 * - `doneAt`: 이 소원을 "했어요" 로 표시한 시각.
 */
export const wish = defineRecord({
  type: "wish",
  table: "goal_wish",
  parent: { type: "goal", column: "goalId", onParentDelete: "tombstone" },
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    text: f.text(),
    writtenAt: f.timestamp({ nullable: true, default: null }),
    doneAt: f.timestamp({ nullable: true, default: null }),
  },
});
