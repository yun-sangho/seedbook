import { defineRecord } from "../define-record";
import { f } from "../fields";

/** 종목 시장·코드 — 비어 있지 않아야 한다 (v5 부터, 이름만 있던 옛 항목은 받지 않는다). */
export const STOCK_CODE_PATTERN = /\S/;

/**
 * 보유 종목 (`stock_holding`). `market`·`ticker` 가 종목 마스터(`Stock`)를 가리키고, `name` 은 시세를 받지
 * 못할 때(오프라인) 보여 줄 이름 캐시다. 통화 칸이 없어 계좌 통화(지금은 KRW)로 본다 (해외 종목은 그때 확장으로 설계한다).
 */
export const holding = defineRecord({
  type: "holding",
  table: "stock_holding",
  parent: { type: "account", column: "accountId", onParentDelete: "tombstone" },
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    market: f.text({ pattern: STOCK_CODE_PATTERN }),
    ticker: f.text({ pattern: STOCK_CODE_PATTERN }),
    name: f.text(),
    quantity: f.decimal({ normalize: ["finiteOrZero"] }),
  },
});
