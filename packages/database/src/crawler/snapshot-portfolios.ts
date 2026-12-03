import { kstDateString } from "@seedbook/domain/kst";
import { db } from "../client";
import { recordPortfolioSnapshots } from "../portfolio-snapshots";
import { crawlerLogger as logger } from "./logger";

/**
 * 포트폴리오별 하루 총액 기록. 계좌 평가 기록 뒤에 부른다 (`runValueRecords`). 날짜를 주지 않으면 오늘 (KST) 이다
 * (주말·휴일도). 실패는 로그만 남기고 false (`snapshotAccounts` 와 같다).
 *
 * @param date KST 날짜 (YYYY-MM-DD). 지난 날을 다시 기록할 때.
 */
export async function snapshotPortfolios(date?: string): Promise<boolean> {
  const target = date ?? kstDateString(new Date());

  try {
    const start = Date.now();
    const result = await recordPortfolioSnapshots(db, target);
    logger.info(`portfolio snapshots recorded: ${target} KST`, {
      ...result,
      seconds: ((Date.now() - start) / 1000).toFixed(1),
    });
    return true;
  } catch (e) {
    logger.error(`portfolio snapshots failed: ${target} KST`, { error: String(e) });
    return false;
  }
}
