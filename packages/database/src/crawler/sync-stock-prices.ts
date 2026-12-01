import { kstDateString, kstDayOfWeek } from "@seedbook/domain/kst";
import { eq, sql } from "drizzle-orm";
import { db } from "../client";
import * as schema from "../schema";
import { crawlerLogger as logger } from "./logger";
import { fetchAllStockPrices } from "./naver";

/**
 * 요청한 종목 중 이 비율을 넘게 실패하면 (재시도 뒤에도) 시세 수집을 실패로 끝낸다. 정상인 날은 실패가 거의 없고
 * (종목마다 이미 두 번 재시도), 몇 종목이 늘 실패하더라도 1% 안쪽이다. 10% (~280종목) 를 넘으면 네이버가 흔들리는
 * 날이다 — 그대로 두면 계좌 기록·알림이 그 종목들은 전날 종가로 돈다. 던지면 `daily-close` 가 `failed` 로 남고
 * 스케줄러가 같은 날 다시 돈다. 거래가 없는 종목(휴장일이면 전부)은 실패가 아니다.
 */
export const MAX_PRICE_FAILURE_RATE = 0.1;

export async function syncStockPrices(date?: Date): Promise<void> {
  const targetDate = date ?? new Date();
  const kstDay = kstDateString(targetDate);

  if (date === undefined) {
    const day = kstDayOfWeek(targetDate);
    if (day === 0 || day === 6) {
      logger.info(`주말(${kstDay} KST), 시세 수집 스킵`);
      return;
    }
  }

  logger.info(`일봉 시세 수집 시작: ${kstDay} KST`);

  // 활성 종목만 가져오기
  const activeStocks = await db
    .select({ market: schema.stock.market, ticker: schema.stock.ticker })
    .from(schema.stock)
    .where(eq(schema.stock.isActive, true));

  logger.info(`활성 종목 ${activeStocks.length}개 시세 수집 시작`);

  const { prices, total, failed } = await fetchAllStockPrices(activeStocks, targetDate);

  logger.info(`${prices.length}개 시세 데이터 DB 저장 시작`);

  let upserted = 0;
  const BATCH_SIZE = 100;

  for (let i = 0; i < prices.length; i += BATCH_SIZE) {
    const batch = prices.slice(i, i + BATCH_SIZE);

    await db
      .insert(schema.stockPrice)
      .values(batch)
      .onConflictDoUpdate({
        target: [
          schema.stockPrice.stockMarket,
          schema.stockPrice.stockTicker,
          schema.stockPrice.date,
        ],
        set: {
          open: sql.raw(`EXCLUDED."open"`),
          high: sql.raw(`EXCLUDED."high"`),
          low: sql.raw(`EXCLUDED."low"`),
          close: sql.raw(`EXCLUDED."close"`),
          volume: sql.raw(`EXCLUDED."volume"`),
          marketCap: sql.raw(`EXCLUDED."marketCap"`),
          change: sql.raw(`EXCLUDED."change"`),
        },
      });

    upserted += batch.length;
  }

  logger.info(`일봉 시세 수집 완료: ${upserted}개 upsert (${kstDay} KST)`);

  // 받은 것은 먼저 저장하고 판단한다 — 다시 돌 때까지 받은 종목만이라도 그 날 종가를 쓴다.
  if (total > 0 && failed / total > MAX_PRICE_FAILURE_RATE) {
    throw new Error(
      `price fetch failed for ${failed}/${total} stocks (over ${MAX_PRICE_FAILURE_RATE * 100}%) on ${kstDay}`
    );
  }
}
