import { computeAccountTotals, type Database, saveValueRecords, schema } from "@seedbook/database";
import { uuidv7 } from "@seedbook/domain";
import { kstDateString } from "@seedbook/domain/kst";
import { recordsFromChanges } from "@seedbook/domain/v1/value-records-from-changes";
import type { RecordChange } from "@server/sync/v2/record-repo";
import { eq } from "drizzle-orm";

/**
 * 동기화 push 가 계좌·보유·현금·포트폴리오·목표 비중·리밸런싱을 실제로 바꾸면 cloud 모드 사용자에 한해 그 행동을 계좌·
 * 포트폴리오 기록에 한 줄씩 쌓는다 (`recordsFromChanges`, 덮어쓰지 않는다). 총액은 지금 값 — 보유 × 오늘까지의 마지막
 * 종가 + 현금.
 *
 * - local 모드(모드 전환 중 합치기 push 포함)면 쓰지 않는다 — 그 기기의 줄은 모드 전환이 따로 올린다.
 * - 바뀐 것이 없는 push(재전송)·기록과 무관한 레코드만 바꾼 push 는 건너뛴다.
 * - 실패는 로그만 남기고 던지지 않는다 — push 는 이미 커밋됐다.
 */

const VALUE_RECORD_TYPES = new Set([
  "account",
  "holding",
  "cash",
  "portfolio",
  "allocation",
  "rebalancing",
]);

export async function recordValuesAfterPush(
  db: Database,
  userId: string,
  changes: readonly RecordChange[],
  now: Date = new Date()
): Promise<void> {
  const valueChanges = changes.filter((change) => VALUE_RECORD_TYPES.has(change.type));
  if (valueChanges.length === 0) return;
  try {
    if (!(await isCloudUser(db, userId))) return;

    const a = schema.investmentAccount;
    const p = schema.portfolio;
    const [accounts, portfolios] = await Promise.all([
      db
        .select({
          id: a.id,
          name: a.accountName,
          portfolioId: a.portfolioId,
          deletedAt: a.deletedAt,
        })
        .from(a)
        .where(eq(a.userId, userId)),
      db.select({ id: p.id, name: p.name }).from(p).where(eq(p.userId, userId)),
    ]);
    const live = accounts.filter((acc) => acc.deletedAt === null);
    const accountTotals = await computeAccountTotals(
      db,
      live.map((acc) => acc.id),
      kstDateString(now)
    );
    const portfolioTotals = new Map<string, number>();
    for (const acc of live) {
      if (!acc.portfolioId) continue;
      portfolioTotals.set(
        acc.portfolioId,
        (portfolioTotals.get(acc.portfolioId) ?? 0) + (accountTotals.get(acc.id) ?? 0)
      );
    }
    const accountOf = new Map(live.map((acc) => [acc.id, acc]));
    const portfolioNameOf = new Map(portfolios.map((row) => [row.id, row.name]));

    const records = recordsFromChanges(valueChanges, {
      occurredAt: now,
      account: (id) => accountOf.get(id) ?? null,
      portfolioName: (id) => portfolioNameOf.get(id) ?? null,
      accountTotal: (id) => accountTotals.get(id) ?? 0,
      portfolioTotal: (id) => portfolioTotals.get(id) ?? 0,
      newId: uuidv7,
    });
    await saveValueRecords(db, userId, records);
  } catch (error) {
    console.error("[sync] recording value records after a push failed", String(error));
  }
}

async function isCloudUser(db: Database, userId: string): Promise<boolean> {
  const p = schema.userPreference;
  const [row] = await db.select({ storageMode: p.storageMode }).from(p).where(eq(p.userId, userId));
  return row?.storageMode === "cloud";
}
