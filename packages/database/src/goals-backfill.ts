import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "./client";
import * as schema from "./schema";
import { reserveChangeSeqs } from "./sync-state";

/**
 * 목표 재설계(스키마 v4) backfill — 포트폴리오 식물 열과 `plant_harvest` 를 `portfolio_goal`·`goal_wish` 로
 * 옮긴다. 변환은 기기·백업과 같은 `up` 단계(`@seedbook/domain/upgrade`)를 스크립트가 넘겨 준다 — database 패키지는
 * 여러 파일에 걸친 domain 모듈을 import 하지 않는다 (`database-imports.test.ts`).
 *
 * 멱등: 같은 입력이면 같은 id 가 나오고(결정적 키), 이미 있는 줄은 건드리지 않는다. 옛 열·표는 지우지 않는다
 * (다음 PR 에서 지운다).
 */

export interface UpgradeRecordRow {
  type: string;
  id: string;
  parentId: string | null;
  values: Record<string, unknown>;
}

/** v3 레코드 → v4 레코드 (`upgradeRecords(records, 3, 4)`). */
export type GoalUpgrade = (records: UpgradeRecordRow[]) => UpgradeRecordRow[];

/** `after` 뒤(null 이면 목록의 처음)에 순서대로 붙일 `count` 개의 sortKey (`@seedbook/domain` `sortKeysAfter`). */
export type SortKeys = (after: string | null, count: number) => string[];

/** 같은 부모 아래 줄마다 순서대로 sortKey (부모별로 처음부터). */
export function sortKeysByParent(
  rows: UpgradeRecordRow[],
  sortKeys: SortKeys
): Map<string, string> {
  const groups = new Map<string, string[]>();
  for (const r of rows) {
    const parent = r.parentId ?? "";
    groups.set(parent, [...(groups.get(parent) ?? []), r.id]);
  }
  const keys = new Map<string, string>();
  for (const ids of groups.values()) {
    const list = sortKeys(null, ids.length);
    ids.forEach((id, i) => keys.set(id, list[i] as string));
  }
  return keys;
}

export interface GoalBackfillSummary {
  users: number;
  goals: number;
  wishes: number;
}

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function backfillGoals(
  db: Database,
  upgrade: GoalUpgrade,
  sortKeys: SortKeys
): Promise<GoalBackfillSummary> {
  const p = schema.portfolio;
  const users = await db.selectDistinct({ userId: p.userId }).from(p).where(isNull(p.deletedAt));
  const total: GoalBackfillSummary = { users: 0, goals: 0, wishes: 0 };
  for (const { userId } of users) {
    if (!userId) continue;
    const summary = await db.transaction((tx) => backfillUserGoals(tx, userId, upgrade, sortKeys));
    total.users += 1;
    total.goals += summary.goals;
    total.wishes += summary.wishes;
  }
  return total;
}

const iso = (value: Date | null) => (value === null ? null : value.toISOString());
const date = (value: unknown) => (typeof value === "string" ? new Date(value) : null);

export async function backfillUserGoals(
  tx: Tx,
  userId: string,
  upgrade: GoalUpgrade,
  sortKeys: SortKeys
): Promise<{ goals: number; wishes: number }> {
  const p = schema.portfolio;
  const h = schema.plantHarvest;
  const [portfolios, harvests] = await Promise.all([
    tx
      .select({
        id: p.id,
        goalAmount: p.goalAmount,
        growthStage: p.growthStage,
        goalHistory: p.goalHistory,
        season: p.season,
        plantKind: p.plantKind,
        wish: p.wish,
        wishHistory: p.wishHistory,
        fruitGoal: p.fruitGoal,
        stageGoals: p.stageGoals,
        stageBase: p.stageBase,
      })
      .from(p)
      .where(and(eq(p.userId, userId), isNull(p.deletedAt))),
    tx
      .select({
        id: h.id,
        sourceId: h.sourceId,
        season: h.season,
        plantKind: h.plantKind,
        wish: h.wish,
        wishHistory: h.wishHistory,
        goals: h.goals,
        harvestedAt: h.harvestedAt,
        doneAt: h.doneAt,
      })
      .from(h)
      .where(and(eq(h.userId, userId), isNull(h.deletedAt))),
  ]);

  const records: UpgradeRecordRow[] = [
    ...portfolios.map(({ id, ...values }) => ({ type: "portfolio", id, parentId: null, values })),
    ...harvests.map(({ id, harvestedAt, doneAt, ...values }) => ({
      type: "harvest",
      id,
      parentId: null,
      values: { ...values, harvestedAt: iso(harvestedAt), doneAt: iso(doneAt) },
    })),
  ];
  const upgraded = upgrade(records);
  const goals = upgraded.filter((r) => r.type === "goal");
  const wishes = upgraded.filter((r) => r.type === "wish");

  // 이미 옮긴 줄은 그대로 둔다 (멱등).
  const g = schema.portfolioGoal;
  const w = schema.goalWish;
  const [existingGoals, existingWishes] = await Promise.all([
    goals.length === 0
      ? []
      : tx
          .select({ id: g.id })
          .from(g)
          .where(
            inArray(
              g.id,
              goals.map((r) => r.id)
            )
          ),
    wishes.length === 0
      ? []
      : tx
          .select({ id: w.id })
          .from(w)
          .where(
            inArray(
              w.id,
              wishes.map((r) => r.id)
            )
          ),
  ]);
  const has = new Set([...existingGoals, ...existingWishes].map((r) => r.id));
  const newGoals = goals.filter((r) => !has.has(r.id));
  const newWishes = wishes.filter((r) => !has.has(r.id));
  const count = newGoals.length + newWishes.length;
  if (count === 0) return { goals: 0, wishes: 0 };

  // 서버가 레코드 표에 쓸 때는 번호를 받는다 (안 받으면 pull 이 놓친다).
  const { first } = await reserveChangeSeqs(tx, userId, count);
  const sortKeyOf = sortKeysByParent([...newGoals, ...newWishes], sortKeys);
  let seq = first;
  for (const r of newGoals) {
    const v = r.values;
    await tx.insert(g).values({
      id: r.id,
      portfolioId: r.parentId as string,
      seq: v.seq as number,
      stages: v.stages as Array<{ amount: number; reachedAt: string | null }>,
      startValue: (v.startValue as number | null) ?? null,
      startedAt: date(v.startedAt),
      endedAt: date(v.endedAt),
      plantKind: (v.plantKind as string | null) ?? null,
      userId,
      changeSeq: seq++,
      sortKey: sortKeyOf.get(r.id) as string,
    });
  }
  for (const r of newWishes) {
    const v = r.values;
    await tx.insert(w).values({
      id: r.id,
      goalId: r.parentId as string,
      text: v.text as string,
      writtenAt: date(v.writtenAt),
      doneAt: date(v.doneAt),
      userId,
      changeSeq: seq++,
      sortKey: sortKeyOf.get(r.id) as string,
    });
  }
  return { goals: newGoals.length, wishes: newWishes.length };
}
