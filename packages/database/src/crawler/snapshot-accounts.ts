import { kstDateString, kstDayOfWeek } from "@seedbook/domain/kst";
import { recordAccountSnapshots } from "../account-snapshots";
import { db } from "../client";
import { crawlerLogger as logger } from "./logger";

/**
 * 계좌별 하루 평가 기록. 오후 시세 수집 뒤 부른다 (`runDailyClose`). 날짜를 주지 않으면 오늘 (KST) 이고
 * 주말이면 건너뛴다. 실패는 로그만 남기고 던지지 않는다 — 시세 수집 결과에 영향을 주지 않는다.
 *
 * @param date KST 날짜 (YYYY-MM-DD). 지난 날을 다시 기록할 때.
 */
export async function snapshotAccounts(date?: string): Promise<boolean> {
  const now = new Date();
  if (date === undefined) {
    const day = kstDayOfWeek(now);
    if (day === 0 || day === 6) {
      logger.info(`주말(${kstDateString(now)} KST), 계좌 평가 기록 스킵`);
      return true;
    }
  }
  const target = date ?? kstDateString(now);

  try {
    const start = Date.now();
    const result = await recordAccountSnapshots(db, target);
    logger.info(`계좌 평가 기록 완료: ${target} KST`, {
      ...result,
      seconds: ((Date.now() - start) / 1000).toFixed(1),
    });
    return true;
  } catch (e) {
    logger.error(`계좌 평가 기록 실패: ${target} KST`, { error: String(e) });
    return false;
  }
}
