import { closeDb, syncStockPrices } from "@seedbook/database";
import { logger } from "../logger.js";

// 수집 로직은 database 패키지(`src/crawler`)에 있다 — 서버 스케줄러와 같이 쓴다.
export { syncStockPrices };

// CLI 직접 실행
if (process.argv[1]?.includes("sync-stock-prices")) {
  const dateArg = process.argv[2];
  const date = dateArg ? new Date(dateArg) : undefined;

  syncStockPrices(date)
    .catch((e) => {
      logger.error("일봉 시세 수집 실패", { error: String(e) });
      process.exit(1);
    })
    .finally(() => closeDb());
}
