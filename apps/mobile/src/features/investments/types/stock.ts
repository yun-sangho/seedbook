/**
 * 주식 종목 마스터 (클라이언트 타입).
 *
 * 앱 코드는 서버 DB 스키마(`@seedbook/database`)를 import 하지 않으므로
 * 순수 interface 로 따로 둔다.
 *
 * `market` / `currency` 는 유니온이 아닌 `string` 으로 열어두어
 * 추후 NASDAQ/NYSE 등 해외 시장이 추가되어도 타입 수정이 필요 없도록 한다.
 */
export interface Stock {
  market: string; // "KOSPI" | "KOSDAQ" | 향후 "NASDAQ" | "NYSE" 등
  ticker: string;
  name: string;
  currency: string; // "KRW" | "USD"
}

export interface StockSearchResponse {
  results: Stock[];
}
