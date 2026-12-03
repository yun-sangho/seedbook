import {
  type Database,
  recordAccountSnapshots,
  recordPortfolioSnapshots,
  schema,
} from "@seedbook/database";
import { uuidv7 } from "@seedbook/domain";
import { kstDateString } from "@seedbook/domain/kst";
import type { RecordChange } from "@server/sync/v2/record-repo";
import { and, eq, inArray } from "drizzle-orm";
import { eventsFromChanges, saveValueEvents } from "./value-events";

/**
 * 사용자가 계좌 금액을 바꾸면(동기화 push 가 계좌·보유·현금·포트폴리오를 실제로 바꾸면) cloud 모드 사용자에 한해
 *
 * 1. 그 사용자의 그날(KST) 계좌·포트폴리오 기록을 지금 값으로 남기고 — 매일 23:59 작업(`value-records`)이 같은 행을
 *    덮어 그날 마지막 값이 된다,
 * 2. 무엇이 바뀌었는지 변경 이벤트(`account_value_event`)를 쌓는다 — 덮어쓰지 않는다.
 *
 * - 그 사용자 것만 계산한다 (`userId`) — 요청마다 다른 사용자까지 보지 않는다. local 모드(모드 전환 중 합치기 push
 *   포함)면 아무것도 쓰지 않는다 — 그 기기의 이벤트는 모드 전환이 따로 올린다.
 * - 바뀐 것이 없는 push(재전송)·금액과 무관한 레코드만 바꾼 push 는 건너뛴다.
 * - 실패는 로그만 남기고 던지지 않는다 — push 는 이미 커밋됐고, 그날 기록은 23:59 작업이 채운다.
 */

const VALUE_RECORD_TYPES = new Set(["account", "holding", "cash", "portfolio"]);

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
    const date = kstDateString(now);
    await recordAccountSnapshots(db, date, { userId });
    await recordPortfolioSnapshots(db, date, { userId });
    await recordEvents(db, userId, valueChanges, date, now);
  } catch (error) {
    console.error("[sync] recording today's values after a push failed", String(error));
  }
}

async function isCloudUser(db: Database, userId: string): Promise<boolean> {
  const p = schema.userPreference;
  const [row] = await db.select({ storageMode: p.storageMode }).from(p).where(eq(p.userId, userId));
  return row?.storageMode === "cloud";
}

async function recordEvents(
  db: Database,
  userId: string,
  changes: readonly RecordChange[],
  date: string,
  now: Date
): Promise<void> {
  const accountIds = [
    ...new Set(
      changes.flatMap((change) => {
        if (change.type === "account") return [change.id];
        return change.parentId ? [change.parentId] : [];
      })
    ),
  ];
  if (accountIds.length === 0) return;

  const a = schema.investmentAccount;
  const accounts = await db
    .select({ id: a.id, portfolioId: a.portfolioId })
    .from(a)
    .where(and(eq(a.userId, userId), inArray(a.id, accountIds)));
  const s = schema.investmentAccountSnapshot;
  const totals = await db
    .select({ accountId: s.accountId, totalValue: s.totalValue })
    .from(s)
    .where(and(inArray(s.accountId, accountIds), eq(s.date, date)));
  const portfolioOf = new Map(accounts.map((row) => [row.id, row.portfolioId]));
  const totalOf = new Map(totals.map((row) => [row.accountId, row.totalValue]));

  const events = eventsFromChanges(changes, {
    date,
    occurredAt: now,
    portfolioOf: (accountId) => portfolioOf.get(accountId) ?? null,
    totalOf: (accountId) => totalOf.get(accountId) ?? null,
    newId: uuidv7,
  });
  if (events.length > 0) await saveValueEvents(db, userId, events);
}
