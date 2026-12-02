/**
 * 네이버 금융 API 크롤러
 * - 전 종목 목록 + 종가: m.stock.naver.com/api/stocks/marketValue
 * - 개별 종목 일봉 OHLCV: api.stock.naver.com/chart/domestic/item
 */

import { kstDateStringCompact, kstMidnight } from "@seedbook/domain/kst";
import { fetchWithRetry } from "./http";
import { crawlerLogger as logger } from "./logger";

const HEADERS = { "User-Agent": "Mozilla/5.0" };
const PAGE_SIZE = 100;

// --- 전 종목 목록 + 당일 종가 ---

interface NaverStockListItem {
  itemCode: string;
  stockName: string;
  closePrice: string;
  accumulatedTradingVolume: string;
  marketValue: string;
  compareToPreviousClosePrice: string;
  stockExchangeType: { nameKor: string };
  /** 종목 종류: "stock" | "etf" | "etn" … */
  stockEndType?: string;
}

interface NaverMarketValueResponse {
  totalCount: number;
  stocks: NaverStockListItem[];
}

export interface StockListItem {
  market: string;
  ticker: string;
  name: string;
  currency: string;
  /** 네이버 stockEndType ("stock" | "etf" | "etn" …). 응답에 없으면 null. */
  securityType: string | null;
}

export interface StockRef {
  market: string;
  ticker: string;
}

export interface StockPriceItem {
  stockMarket: string;
  stockTicker: string;
  date: Date;
  open: bigint;
  high: bigint;
  low: bigint;
  close: bigint;
  volume: bigint;
  marketCap: bigint | null;
  change: bigint | null;
}

async function fetchMarketStocks(market: "KOSPI" | "KOSDAQ"): Promise<NaverStockListItem[]> {
  const allStocks: NaverStockListItem[] = [];
  const seen = new Set<string>();
  let page = 1;
  // 방어적 상한: PAGE_SIZE=100 기준, KOSPI/KOSDAQ 합쳐도 3천 미만이므로 100페이지면
  // 충분하다. totalCount 가 비정상 값을 주거나 stocks 가 계속 꽉 차는
  // 경우 무한 루프를 막는다.
  const MAX_PAGES = 100;

  while (page <= MAX_PAGES) {
    const url = `https://m.stock.naver.com/api/stocks/marketValue/${market}?page=${page}&pageSize=${PAGE_SIZE}`;

    const resp = await fetchWithRetry(
      url,
      { headers: HEADERS },
      { label: `Naver ${market} p${page}` }
    );

    const data = (await resp.json()) as NaverMarketValueResponse;

    if (!data || !Array.isArray(data.stocks)) {
      throw new Error(`Naver ${market} p${page} 응답 포맷 이상: stocks 가 배열이 아님`);
    }

    // 시가총액 순이라 조회 중 순위가 바뀌면 같은 종목이 다음 페이지에 또 온다 — 한 번만 둔다
    // (upsert 한 배치에 같은 키가 두 번 들어가면 실패한다).
    for (const stock of data.stocks) {
      if (seen.has(stock.itemCode)) continue;
      seen.add(stock.itemCode);
      allStocks.push(stock);
    }

    const reachedTotal = typeof data.totalCount === "number" && allStocks.length >= data.totalCount;
    const shortPage = data.stocks.length < PAGE_SIZE;

    if (reachedTotal || shortPage) {
      break;
    }

    page++;

    // rate limit
    await sleep(200);
  }

  return allStocks;
}

export async function fetchAllStocks(): Promise<StockListItem[]> {
  logger.info("네이버 금융에서 전 종목 목록 조회 중...");

  // 한쪽 시장이 실패해도 다른 쪽 시장 데이터는 살린다.
  // (전체 reject 되면 상위 syncStockList 가 "아무것도 못 받았다" 로 판단해서
  // 전 종목을 비활성화하는 사고로 이어질 수 있다.)
  const [kospiResult, kosdaqResult] = await Promise.allSettled([
    fetchMarketStocks("KOSPI"),
    fetchMarketStocks("KOSDAQ"),
  ]);

  const kospi = kospiResult.status === "fulfilled" ? kospiResult.value : null;
  const kosdaq = kosdaqResult.status === "fulfilled" ? kosdaqResult.value : null;

  if (kospiResult.status === "rejected") {
    logger.error("KOSPI 목록 조회 실패", {
      error: String(kospiResult.reason),
    });
  }
  if (kosdaqResult.status === "rejected") {
    logger.error("KOSDAQ 목록 조회 실패", {
      error: String(kosdaqResult.reason),
    });
  }

  if (!kospi && !kosdaq) {
    throw new Error("KOSPI/KOSDAQ 모두 실패");
  }

  const toItem = (market: string, s: NaverStockListItem): StockListItem => ({
    market,
    ticker: s.itemCode,
    name: s.stockName,
    currency: "KRW",
    securityType: s.stockEndType || null,
  });
  const stocks: StockListItem[] = [
    ...(kospi ?? []).map((s) => toItem("KOSPI", s)),
    ...(kosdaq ?? []).map((s) => toItem("KOSDAQ", s)),
  ];

  logger.info(
    `전 종목 목록 조회 완료: KOSPI ${kospi?.length ?? 0} + KOSDAQ ${kosdaq?.length ?? 0} = ${stocks.length}`
  );
  return stocks;
}

// --- 개별 종목 일봉 OHLCV ---

interface NaverChartItem {
  localDate: string;
  closePrice: number;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  accumulatedTradingVolume: number;
}

/**
 * 한 종목의 그 날 일봉. 거래가 없는 날(휴장일·거래 정지)은 null, 요청이 실패하면 던진다.
 * 개별 종목은 2800+ 개라 재시도 횟수를 줄여 종목당 시간을 제한한다 (최대 ~33초: 10초 × 3번 + 대기 1·2초).
 */
async function requestStockDailyPrice(ref: StockRef, date: Date): Promise<StockPriceItem | null> {
  // 네이버 API 는 KST 기준 YYYYMMDD 를 원한다. 컨테이너 TZ 와 무관하게 KST 로 포맷.
  const dateStr = kstDateStringCompact(date);
  const url = `https://api.stock.naver.com/chart/domestic/item/${ref.ticker}/day?startDateTime=${dateStr}&endDateTime=${dateStr}`;

  const resp = await fetchWithRetry(
    url,
    { headers: HEADERS },
    { label: `Naver chart ${ref.market}:${ref.ticker}`, retries: 2, timeoutMs: 10_000 }
  );

  const data = (await resp.json()) as NaverChartItem[];
  if (!Array.isArray(data) || data.length === 0) return null;

  const item = data[0]!;
  return {
    stockMarket: ref.market,
    stockTicker: ref.ticker,
    // DB 에는 "해당 KST 거래일의 자정 (00:00 KST)" instant 를 canonical 값으로
    // 저장한다. 16:30 KST 에 호출되든 새벽에 호출되든 같은 거래일이면 같은
    // instant 가 되어야 unique index 가 중복을 정상 판정한다.
    date: kstMidnight(date),
    open: BigInt(Math.round(item.openPrice)),
    high: BigInt(Math.round(item.highPrice)),
    low: BigInt(Math.round(item.lowPrice)),
    close: BigInt(Math.round(item.closePrice)),
    volume: BigInt(Math.round(item.accumulatedTradingVolume)),
    marketCap: null,
    change: null,
  };
}

/** 한 종목의 그 날 일봉. 거래가 없거나 요청이 실패하면 null (실패는 로그만 남긴다). */
export async function fetchStockDailyPrice(
  ref: StockRef,
  date: Date
): Promise<StockPriceItem | null> {
  try {
    return await requestStockDailyPrice(ref, date);
  } catch (err) {
    logger.warn(`시세 조회 실패 ${ref.market}:${ref.ticker}`, { error: String(err) });
    return null;
  }
}

export interface StockPricesResult {
  prices: StockPriceItem[];
  /** 요청한 종목 수. */
  total: number;
  /** 요청이 실패한 종목 수 (재시도 뒤에도). */
  failed: number;
  /** 그 날 거래가 없던 종목 수 (휴장일이면 전부). 실패가 아니다. */
  empty: number;
}

export interface FetchAllStockPricesOptions {
  concurrency?: number;
  /** 이만큼 잇달아 실패하면 네이버가 멈췄다고 보고 나머지를 부르지 않고 던진다. */
  maxConsecutiveFailures?: number;
  /** 수집을 시작하고 이 시간이 지나면 나머지를 부르지 않고 던진다. */
  deadlineMs?: number;
}

/**
 * 정상이면 실패가 거의 없다 (종목마다 이미 두 번 재시도한다). 25개(5개씩 다섯 묶음)가 잇달아 실패하면 네이버가
 * 멈췄거나 막은 것이다 — 종목당 ~33초 × 2800개 ≈ 5시간을 다 기다리면 직렬 스케줄러의 다음 작업까지 막힌다.
 * 다섯 묶음이면 ~3분 안에 멈춘다.
 */
export const MAX_CONSECUTIVE_PRICE_FAILURES = 25;
/** 정상 수집은 2800개 / 5개씩 × (응답 + 쉬는 100ms) ≈ 3분. 그 몇 배를 넘기면 끊는다. */
export const PRICE_FETCH_DEADLINE_MS = 20 * 60 * 1000;

export async function fetchAllStockPrices(
  refs: StockRef[],
  date: Date,
  {
    concurrency = 5,
    maxConsecutiveFailures = MAX_CONSECUTIVE_PRICE_FAILURES,
    deadlineMs = PRICE_FETCH_DEADLINE_MS,
  }: FetchAllStockPricesOptions = {}
): Promise<StockPricesResult> {
  const prices: StockPriceItem[] = [];
  const total = refs.length;
  const deadline = Date.now() + deadlineMs;
  let failed = 0;
  let empty = 0;
  let consecutiveFailures = 0;

  for (let i = 0; i < total; i += concurrency) {
    if (Date.now() > deadline) {
      throw new Error(
        `price fetch passed its deadline (${deadlineMs / 1000}s) at ${i}/${total} — failed ${failed}`
      );
    }

    const batch = refs.slice(i, i + concurrency);
    const outcomes = await Promise.allSettled(
      batch.map((ref) => requestStockDailyPrice(ref, date))
    );

    outcomes.forEach((outcome, index) => {
      if (outcome.status === "rejected") {
        failed++;
        consecutiveFailures++;
        const ref = batch[index]!;
        logger.warn(`시세 조회 실패 ${ref.market}:${ref.ticker}`, {
          error: String(outcome.reason),
        });
        return;
      }
      consecutiveFailures = 0;
      if (outcome.value) prices.push(outcome.value);
      else empty++;
    });

    if (consecutiveFailures >= maxConsecutiveFailures) {
      throw new Error(
        `price fetch stopped: ${consecutiveFailures} in a row failed at ${i + batch.length}/${total}`
      );
    }

    if (i % 500 === 0 && i > 0) {
      logger.info(`시세 수집 진행: ${i}/${total} (실패 ${failed})`);
    }

    // rate limit
    await sleep(100);
  }

  logger.info(
    `시세 수집 완료: 성공 ${prices.length}, 거래 없음 ${empty}, 실패 ${failed}, 총 ${total}`
  );

  return { prices, total, failed, empty };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
