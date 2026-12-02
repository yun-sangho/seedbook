import type { AccountCountry, AccountKind } from "@seedbook/domain";

/**
 * 보유 주식 (레코드 `holding`). `market`·`ticker` 가 종목 마스터(`Stock`)를 가리키고 `name` 은 시세를 받지 못할 때
 * 보여 줄 이름 캐시다. 금액은 원 하나라 통화 칸이 없다.
 */
export interface StockHolding {
  id: string; // `uuidv7()` 로 생성된 UUID (옛 데이터는 v4)
  market: string; // "KOSPI" | "KOSDAQ" | 향후 "NASDAQ" 등
  ticker: string; // 종목 티커
  name: string; // 종목명
  quantity: number; // 보유 수량
}

/**
 * 현금성 자산 항목 (예수금, CMA, MMF 등)
 */
export interface CashItem {
  id: string; // `uuidv7()` 로 생성된 UUID (옛 데이터는 v4)
  label: string; // 사용자 편집 가능 (기본값: "예수금")
  amount: number; // 원 단위
}

/**
 * 투자 계좌 (레코드 `account` + 하위 `holding`·`cash`). 평가금액은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로
 * 계산한다 (`liveAccountValue`). 하루 평가 기록은 계좌 기록(서버 `investment_account_snapshot`, 기기 기록)이다.
 */
export interface InvestmentItem {
  id: string; // `uuidv7()` 로 생성된 UUID (옛 데이터는 v4)
  accountName: string;
  country: AccountCountry; // 계좌가 있는 나라 (계좌 종류 표·통화를 정한다)
  accountKind: AccountKind;
  principal: number; // 투자원금 (계좌 통화 최소 단위, 지금은 원)
  holdings: StockHolding[]; // 보유 주식 목록
  cashItems: CashItem[]; // 현금성 자산 목록
  color: string; // 차트 표시 색상
}

/** 지금 평가금액(`value`, 원)을 붙인 계좌 — 표시용, 저장하지 않는다 (`withLiveValues`). */
export interface ValuedAccount extends InvestmentItem {
  value: number;
}
