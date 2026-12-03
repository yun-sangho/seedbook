import { kstDateString } from "@seedbook/domain/kst";
import { recordAccountSnapshots } from "../account-snapshots";
import { db } from "../client";
import { crawlerLogger as logger } from "./logger";

/**
 * 계좌별 하루 평가 기록. 매일 KST 23:59 작업(`runValueRecords`)이 부른다. 날짜를 주지 않으면 오늘 (KST) 이다
 * (주말·휴일도 — 기록은 매일이다). 실패는 로그만 남기고 false — 작업이 던질지 정한다.
 *
 * @param date KST 날짜 (YYYY-MM-DD). 지난 날을 다시 기록할 때.
 */
export async function snapshotAccounts(date?: string): Promise<boolean> {
  const target = date ?? kstDateString(new Date());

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
