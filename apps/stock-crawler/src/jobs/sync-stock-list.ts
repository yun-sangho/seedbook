import { closeDb, syncStockList } from "@seedbook/database";
import { logger } from "../logger.js";

// 수집 로직은 database 패키지(`src/crawler`)에 있다 — 서버 스케줄러와 같이 쓴다.
export { syncStockList };

// CLI 직접 실행
if (process.argv[1]?.includes("sync-stock-list")) {
  syncStockList()
    .catch((e) => {
      logger.error("종목 목록 동기화 실패", { error: String(e) });
      process.exit(1);
    })
    .finally(() => closeDb());
}
