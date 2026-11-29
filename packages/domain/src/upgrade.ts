import { deriveRecordId } from "./define-record";
import { GOAL_STAGE_COUNT, goal } from "./records/goal";
import { uuidv5 } from "./uuid-v5";
import { SCHEMA_VERSION } from "./version";

/**
 * 깨는 변경의 `up` 단계 (CLAUDE.md "동기화 규칙"). 기기 레코드·outbox, 백업 불러오기, 서버 backfill 이 같은
 * 함수를 쓴다 — 같은 입력이면 같은 id 의 같은 레코드가 나오므로 따로 옮겨도 한 줄로 수렴한다. 단계는 지우지
 * 않는다 (오래된 기기·옛 백업이 여러 버전을 건너뛴다).
 */

/** 단계가 다루는 레코드 한 줄 — 저장 형식과 상관없는 모양. */
export interface UpgradeRecord {
  type: string;
  id: string;
  parentId: string | null;
  values: Record<string, unknown>;
}

type UpStep = (records: UpgradeRecord[]) => UpgradeRecord[];

/** `from` 버전 레코드를 `from + 1` 로. 확장만 있던 버전은 단계가 없다. */
const UP_STEPS: Partial<Record<number, UpStep>> = {
  3: goalsFromPlants,
};

/** `fromVersion` 레코드를 지금 버전(`SCHEMA_VERSION`) 모양으로. 이미 지금 버전이면 같은 배열을 돌려준다. */
export function upgradeRecords(records: UpgradeRecord[], fromVersion: number): UpgradeRecord[] {
  let next = records;
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) {
    const step = UP_STEPS[v];
    if (step) next = step(next);
  }
  return next;
}

/** `fromVersion` 에서 지금 버전으로 갈 때 바뀌는 것이 있는지 (없으면 옮길 필요가 없다). */
export function needsUpgrade(fromVersion: number): boolean {
  for (let v = fromVersion; v < SCHEMA_VERSION; v++) if (UP_STEPS[v]) return true;
  return false;
}

// ─── 3 → 4: 포트폴리오 식물 필드·수확 기록 → goal·wish ──────────────────────────

/** v3 포트폴리오의 식물 필드 (v4 에서 없어진다). */
const PLANT_FIELDS = [
  "goalAmount",
  "growthStage",
  "goalHistory",
  "season",
  "plantKind",
  "plantName",
  "wish",
  "wishHistory",
  "fruitGoal",
  "stageGoals",
  "stageBase",
] as const;

interface ReachedGoal {
  amount: number;
  reachedAt: string;
}

interface OldWish {
  wish: string;
  at: string | null;
}

function reachedGoal(value: unknown): ReachedGoal | null {
  if (typeof value !== "object" || value === null) return null;
  const { amount, reachedAt } = value as Record<string, unknown>;
  return typeof amount === "number" && typeof reachedAt === "string" ? { amount, reachedAt } : null;
}

function reachedList(value: unknown): ReachedGoal[] {
  return Array.isArray(value)
    ? value.map(reachedGoal).filter((g): g is ReachedGoal => g !== null)
    : [];
}

function amounts(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((v): v is number => typeof v === "number") : [];
}

function oldWishes(history: unknown, current: unknown): OldWish[] {
  const list = Array.isArray(history)
    ? history.flatMap((entry): OldWish[] => {
        if (typeof entry !== "object" || entry === null) return [];
        const { wish, at } = entry as Record<string, unknown>;
        return typeof wish === "string" ? [{ wish, at: typeof at === "string" ? at : null }] : [];
      })
    : [];
  // 소원 이력이 생기기 전에 정한 소원 — 적은 때를 모른다.
  if (list.length === 0 && typeof current === "string" && current !== "") {
    return [{ wish: current, at: null }];
  }
  return list;
}

const text = (value: unknown) => (typeof value === "string" ? value : null);
const int = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isSafeInteger(value) ? value : fallback;

function goalRecord(
  portfolioId: string,
  seq: number,
  values: Omit<Record<string, unknown>, "seq">
): UpgradeRecord {
  return {
    type: "goal",
    id: deriveRecordId(goal, { parentId: portfolioId, fields: { seq } }),
    parentId: portfolioId,
    values: { seq, ...values },
  };
}

function wishRecords(goalId: string, wishes: OldWish[], doneAt: string | null): UpgradeRecord[] {
  return wishes.map((w, i) => ({
    type: "wish",
    id: uuidv5(goalId, `wish:${i}`),
    parentId: goalId,
    // "했어요" 는 마지막(그때의) 소원에 남긴다.
    values: { text: w.wish, writtenAt: w.at, doneAt: i === wishes.length - 1 ? doneAt : null },
  }));
}

/**
 * 시작일을 짐작한다 (v4 전에는 저장하지 않았다) — 바로 앞 목표를 수확한 날, 없으면 심을 때 적은 첫 소원의
 * 시각, 그것도 없으면 모른다 (null).
 */
function guessStartedAt(previousHarvestedAt: string | null, wishes: OldWish[]): string | null {
  return previousHarvestedAt ?? wishes[0]?.at ?? null;
}

function goalsFromPlants(records: UpgradeRecord[]): UpgradeRecord[] {
  const portfolios = new Map(
    records.filter((r) => r.type === "portfolio").map((r) => [r.id, r] as const)
  );
  // 포트폴리오별 수확 기록 (수확 주기 순). 포트폴리오가 없으면 그 목표도 함께 지운 것으로 본다.
  const harvests = new Map<string, UpgradeRecord[]>();
  for (const r of records) {
    if (r.type !== "harvest") continue;
    const sourceId = text(r.values.sourceId);
    if (sourceId === null || !portfolios.has(sourceId)) continue;
    harvests.set(sourceId, [...(harvests.get(sourceId) ?? []), r]);
  }
  for (const list of harvests.values()) {
    list.sort((a, b) => int(a.values.season, 0) - int(b.values.season, 0));
  }
  const harvestedAt = (portfolioId: string, season: number) =>
    text(
      harvests.get(portfolioId)?.find((h) => int(h.values.season, 0) === season)?.values.harvestedAt
    );

  const out: UpgradeRecord[] = [];
  for (const r of records) {
    if (r.type === "harvest") continue;
    if (r.type !== "portfolio") {
      out.push(r);
      continue;
    }
    const values = { ...r.values };
    for (const field of PLANT_FIELDS) delete values[field];
    out.push({ ...r, values });

    // 지난 목표 (수확 기록).
    for (const h of harvests.get(r.id) ?? []) {
      const seq = int(h.values.season, 1);
      const wishes = oldWishes(h.values.wishHistory, h.values.wish);
      const g = goalRecord(r.id, seq, {
        stages: reachedList(h.values.goals)
          .slice(0, GOAL_STAGE_COUNT)
          .map((s) => ({ amount: s.amount, reachedAt: s.reachedAt })),
        startValue: null,
        startedAt: guessStartedAt(harvestedAt(r.id, seq - 1), wishes),
        endedAt: text(h.values.harvestedAt),
        plantKind: text(h.values.plantKind),
      });
      out.push(g, ...wishRecords(g.id, wishes, text(h.values.doneAt)));
    }

    // 진행 중 목표 (지금 식물). 목표가 없으면(빈 화분) 없다.
    const v = r.values;
    const fruit = reachedGoal(v.fruitGoal);
    const reachedStages = [...reachedList(v.goalHistory), ...(fruit ? [fruit] : [])];
    const goalAmount = typeof v.goalAmount === "number" ? v.goalAmount : null;
    const planned = amounts(v.stageGoals);
    // 단계 목표가 없는 예전 식물은 이룬 목표 + 지금 목표가 단계다.
    const stageAmounts =
      planned.length > 0
        ? planned
        : [
            ...reachedStages.map((s) => s.amount),
            ...(goalAmount !== null && !fruit ? [goalAmount] : []),
          ];
    if (stageAmounts.length === 0) continue;
    const seq = int(v.season, 1);
    const wishes = oldWishes(v.wishHistory, v.wish);
    const g = goalRecord(r.id, seq, {
      stages: stageAmounts.slice(0, GOAL_STAGE_COUNT).map((amount, i) => ({
        amount,
        reachedAt: reachedStages[i]?.reachedAt ?? null,
      })),
      startValue: typeof v.stageBase === "number" ? v.stageBase : null,
      startedAt: guessStartedAt(harvestedAt(r.id, seq - 1), wishes),
      endedAt: null,
      plantKind: text(v.plantKind),
    });
    out.push(g, ...wishRecords(g.id, wishes, null));
  }
  return out;
}
