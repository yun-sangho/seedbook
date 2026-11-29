import { defineRecord } from "../define-record";
import { f } from "../fields";

export const DRIFT_MODES = ["relative", "absolute"] as const;

/**
 * 포트폴리오 (`portfolio`). 연결된 계좌는 `account.portfolioId` 가 정한다. 목표(식물)는 하위 레코드 `goal`,
 * 종목별 목표 비중은 `allocation` 이다.
 *
 * - `driftMode`: 비중 이탈 판정 방식. 기본은 목표 비중 대비 비율(`relative`).
 * - 비중 이탈을 처음 본 날(식물 시듦)은 레코드가 아니라 기기 상태다 — 보는 순간의 판정이라 기기마다 달라도
 *   된다 (사용자 결정 2026-11-30). 알림용 이탈 시작일은 서버 `drift_notification_state` 가 따로 둔다.
 */
export const portfolio = defineRecord({
  type: "portfolio",
  table: "portfolio",
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    name: f.text(),
    color: f.text(),
    driftMode: f.enum(DRIFT_MODES, { default: "relative" }),
    driftThresholdPercent: f.decimal({ min: 0, default: 5, normalize: ["finiteOrZero", "clamp"] }),
  },
});
