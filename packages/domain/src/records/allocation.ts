import { defineRecord } from "../define-record";
import { f } from "../fields";
import { STOCK_CODE_PATTERN } from "./holding";

/**
 * 포트폴리오의 종목별 목표 비중 (`portfolio_allocation`). `targetPercent` 는 % (소수 허용). `market`·`ticker` 가
 * 종목 마스터를 가리키고 `name` 은 이름 캐시다.
 */
export const allocation = defineRecord({
  type: "allocation",
  table: "portfolio_allocation",
  parent: { type: "portfolio", column: "portfolioId", onParentDelete: "tombstone" },
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    market: f.text({ pattern: STOCK_CODE_PATTERN }),
    ticker: f.text({ pattern: STOCK_CODE_PATTERN }),
    name: f.text(),
    targetPercent: f.decimal({ normalize: ["finiteOrZero"] }),
  },
});
