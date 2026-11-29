import { defineRecord } from "../define-record";
import { f } from "../fields";

export const DRIFT_MODES = ["relative", "absolute"] as const;

/**
 * 포트폴리오 (`portfolio`). 연결된 계좌는 `account.portfolioId` 가 정한다. 목표(식물)는 하위 레코드 `goal`,
 * 종목별 목표 비중은 `allocation` 이다.
 *
 * - `driftMode` 기본값은 방식이 생기기 전의 판정(%p 차이)인 `absolute` 다. 새 포트폴리오는 앱이
 *   `relative` 를 보낸다.
 * - `driftSince` 는 비중 이탈을 처음 본 시각 (KST 날짜 시작). 목표와 무관하다.
 */
export const portfolio = defineRecord({
  type: "portfolio",
  table: "portfolio",
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    name: f.text(),
    color: f.text(),
    note: f.text({ default: "" }),
    driftMode: f.enum(DRIFT_MODES, { default: "absolute" }),
    driftThresholdPercent: f.decimal({ min: 0, default: 5, normalize: ["finiteOrZero", "clamp"] }),
    driftSince: f.timestamp({ nullable: true, default: null }),
  },
});
