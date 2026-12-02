import { UUID_PATTERN } from "./fields";
import { GOAL_STAGE_COUNT, goalIdFor } from "./records/goal";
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
  /** 목록 순서 (넘기면 id 가 바뀌는 레코드도 그대로 이어받는다). */
  sortKey?: string | null;
}

type UpStep = (records: UpgradeRecord[]) => UpgradeRecord[];

/** `from` 버전 레코드를 `from + 1` 로. 확장만 있던 버전은 단계가 없다. */
const UP_STEPS: Partial<Record<number, UpStep>> = {
  3: goalsFromPlants,
  4: tidyV5,
  6: dropV6Rebalancings,
  7: dropV7SortKeys,
  8: roundV8FilledAmounts,
};

/**
 * `fromVersion` 레코드를 `toVersion` (기본 지금 버전 `SCHEMA_VERSION`) 모양으로. 바뀌는 것이 없으면 같은 배열을
 * 돌려준다.
 */
export function upgradeRecords(
  records: UpgradeRecord[],
  fromVersion: number,
  toVersion: number = SCHEMA_VERSION
): UpgradeRecord[] {
  let next = records;
  for (let v = fromVersion; v < toVersion; v++) {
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
    id: goalIdFor(portfolioId, seq),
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

// ─── 4 → 5: 출시 전 데이터 구조 정리 ─────────────────────────────────────────────
//
// 이 단계는 이미 v5 모양인 레코드를 다시 받아도 그대로 둔다 (기기에는 옛 필드가 남아 있을 수 있다 — 정의 밖
// 필드도 보관한다). 그래서 기기·백업·서버가 어디서 몇 번 돌려도 같은 결과다.

/** v4 계좌 종류 (화면 문구를 값으로 저장했다) → v5 코드값. 모르는 값은 `other`. */
const ACCOUNT_KIND_OF_TYPE: Record<string, string> = {
  // copy-ignore: v4 에 저장된 값 (옛 데이터를 읽는다)
  "일반 투자 계좌": "general",
  // copy-ignore: v4 에 저장된 값
  "ISA 계좌": "isa",
  // copy-ignore: v4 에 저장된 값
  "IRP 계좌": "irp",
  // copy-ignore: v4 에 저장된 값
  "연금저축 계좌": "pension",
  // copy-ignore: v4 에 저장된 값
  "해외 투자 계좌": "foreign",
};

/** v4 매매 (화면 문구) → v5 코드값. */
const TASK_ACTION_OF: Record<string, string> = {
  // copy-ignore: v4 에 저장된 값
  매수: "buy",
  // copy-ignore: v4 에 저장된 값
  매도: "sell",
};

/** v5 에서 지운 필드 (레코드 타입별). */
const REMOVED_FIELDS: Record<string, readonly string[]> = {
  account: ["accountType", "currency", "initialInvestment", "currentValue", "note"],
  holding: ["currency", "memo"],
  allocation: ["currency"],
  portfolio: ["note", "driftSince"],
  rebalancing: ["accountId", "accountName", "cashDelta", "result"],
  rebalancingTask: ["executedQuantity", "executedPrice", "done"],
};

/** v5 에서 지운 레코드 타입 — 계좌 금액 기록 (일별 평가는 계좌 기록 하나로). */
const REMOVED_TYPES = new Set(["accountRecord"]);

/** 부모 id 가 UUID 가 아니면 (기기 안에서만 쓰던 옛 id) 동기화되지 않는 기기 id 를 만든다. */
function childIdOf(parentId: string, name: string): string {
  return UUID_PATTERN.test(parentId) ? uuidv5(parentId, name) : `${parentId}:${name}`;
}

/** 리밸런싱에 걸린 계좌 레코드 id — uuidv5(rebalancingId, accountId) (정의의 derived 키와 같다). */
export function rebalancingAccountIdFor(rebalancingId: string, accountId: string): string {
  return childIdOf(rebalancingId, accountId);
}

/** 리밸런싱 할 일 id — uuidv5(계좌 줄 id, allocationId) (v7 정의의 derived 키와 같다). */
export function rebalancingTaskIdFor(rebalancingAccountId: string, allocationId: string): string {
  return childIdOf(rebalancingAccountId, allocationId);
}

/** v5–v6 할 일 id — uuidv5(rebalancingId, "<accountId>:<allocationId>"). 4 → 5 단계만 쓴다. */
function v5RebalancingTaskIdFor(
  rebalancingId: string,
  accountId: string,
  allocationId: string
): string {
  return childIdOf(rebalancingId, `${accountId}:${allocationId}`);
}

const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function withoutRemoved(type: string, values: Record<string, unknown>) {
  const next = { ...values };
  for (const field of REMOVED_FIELDS[type] ?? []) delete next[field];
  return next;
}

function tidyAccount(values: Record<string, unknown>): Record<string, unknown> {
  const next = withoutRemoved("account", values);
  if (!("accountKind" in values)) {
    const type = text(values.accountType);
    next.accountKind = (type !== null && ACCOUNT_KIND_OF_TYPE[type]) || "other";
  }
  if (!("principal" in values)) {
    const principal = num(values.initialInvestment);
    next.principal = principal === null ? 0 : Math.trunc(principal);
  }
  return next;
}

/**
 * v4 할 일 상태 짐작 (`done` + 주문 값) → `status`. 체결한 할 일의 `executed*` (실제로 사고판 수량·가격) 은
 * `filled*` (누적 수량·금액) 로 옮긴다. 값 없이 체크했으면 비워 둔다 (권장 수량·시작 가격대로 거래한 것).
 */
function tidyTaskStatus(values: Record<string, unknown>): Record<string, unknown> {
  const next = withoutRemoved("rebalancingTask", values);
  if ("status" in values) return next;
  const ordered = num(values.orderedQuantity) !== null && num(values.orderedPrice) !== null;
  if (values.done !== true) {
    next.status = ordered ? "ordered" : "pending";
    return next;
  }
  next.status = "filled";
  const executedQuantity = num(values.executedQuantity);
  const executedPrice = num(values.executedPrice);
  if (executedQuantity !== null) {
    next.filledQuantity = executedQuantity;
    next.filledAmount = executedPrice === null ? null : executedQuantity * executedPrice;
  } else if (executedPrice !== null && num(values.quantity) !== null) {
    const quantity = num(values.quantity) as number;
    next.filledQuantity = quantity;
    next.filledAmount = quantity * executedPrice;
  } else {
    next.filledQuantity = null;
    next.filledAmount = null;
  }
  return next;
}

function tidyV5(records: UpgradeRecord[]): UpgradeRecord[] {
  // v4 리밸런싱의 계좌 (할 일의 새 키와 `accountId` 를 정한다). 이미 v5 면 (`scope` 가 있다) 없다.
  const v4Rebalancings = new Map<string, Record<string, unknown>>();
  for (const r of records) {
    if (r.type === "rebalancing" && !("scope" in r.values)) v4Rebalancings.set(r.id, r.values);
  }

  const out: UpgradeRecord[] = [];
  for (const r of records) {
    if (REMOVED_TYPES.has(r.type)) continue;
    switch (r.type) {
      case "account":
        out.push({ ...r, values: tidyAccount(r.values) });
        break;
      case "holding":
      case "allocation":
      case "portfolio":
        out.push({ ...r, values: withoutRemoved(r.type, r.values) });
        break;
      case "rebalancing": {
        const old = v4Rebalancings.get(r.id);
        if (!old) {
          out.push(r);
          break;
        }
        out.push({ ...r, values: { ...withoutRemoved("rebalancing", old), scope: "account" } });
        const accountId = text(old.accountId) ?? "";
        out.push({
          type: "rebalancingAccount",
          id: rebalancingAccountIdFor(r.id, accountId),
          parentId: r.id,
          sortKey: null,
          values: {
            accountId,
            accountName: text(old.accountName) ?? "",
            cashDelta: Math.round(num(old.cashDelta) ?? 0),
            result: old.result ?? null,
          },
        });
        break;
      }
      case "rebalancingTask": {
        if ("accountId" in r.values) {
          out.push({ ...r, values: tidyTaskStatus(r.values) });
          break;
        }
        // 부모 리밸런싱이 없으면 (함께 지운 것) 옮기지 않는다.
        const parent = r.parentId === null ? undefined : v4Rebalancings.get(r.parentId);
        if (!parent || r.parentId === null) break;
        const accountId = text(parent.accountId) ?? "";
        const allocationId = text(r.values.allocationId) ?? "";
        out.push({
          ...r,
          id: v5RebalancingTaskIdFor(r.parentId, accountId, allocationId),
          values: {
            ...tidyTaskStatus(r.values),
            accountId,
            action: TASK_ACTION_OF[text(r.values.action) ?? ""] ?? r.values.action,
          },
        });
        break;
      }
      default:
        out.push(r);
    }
  }
  return out;
}

// ─── 6 → 7: 리밸런싱 다시 설계 ────────────────────────────────────────────────────

/** v7 이전 리밸런싱 레코드 타입. 새 모양의 시작 스냅샷(예수금·보유 수량·목표 비중)이 없어 옮길 수 없다. */
const V6_REBALANCING_TYPES = new Set(["rebalancing", "rebalancingAccount", "rebalancingTask"]);

/**
 * 옛 리밸런싱 기록을 버린다 (출시 전, 2026-12 사용자 결정 — 서버도 표를 새로 만든다). 남길 것이 없으면 같은
 * 배열을 돌려준다.
 */
function dropV6Rebalancings(records: UpgradeRecord[]): UpgradeRecord[] {
  if (!records.some((r) => V6_REBALANCING_TYPES.has(r.type))) return records;
  return records.filter((r) => !V6_REBALANCING_TYPES.has(r.type));
}

// ─── 7 → 8: 목록 순서는 포트폴리오만 ──────────────────────────────────────────────

/** v8 에서 sortKey 를 잃은 타입 (화면이 필드로 정렬하고 같으면 id 순). */
const V7_UNSORTED_TYPES = new Set(["account", "holding", "cash", "allocation", "goal", "wish"]);

/**
 * 그 타입의 sortKey 를 비운다 (출시 전, 2026-12 사용자 결정 — 서버도 칸을 지운다). 비울 것이 없으면 같은 배열을
 * 돌려준다.
 */
function dropV7SortKeys(records: UpgradeRecord[]): UpgradeRecord[] {
  const stale = (r: UpgradeRecord) => V7_UNSORTED_TYPES.has(r.type) && r.sortKey != null;
  if (!records.some(stale)) return records;
  return records.map((r) => (stale(r) ? { ...r, sortKey: null } : r));
}

// ─── 8 → 9: 주문 체결 금액은 원 정수 ──────────────────────────────────────────────

const hasFraction = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && !Number.isInteger(value);

/**
 * 주문 체결 금액(`filledAmount`)을 원 정수로 반올림한다 (v9 에서 money 가 됐다 — 정의의 normalize 와 같다). 고칠
 * 것이 없으면 같은 배열을 돌려준다.
 */
function roundV8FilledAmounts(records: UpgradeRecord[]): UpgradeRecord[] {
  const stale = (r: UpgradeRecord) =>
    r.type === "rebalancingOrder" && hasFraction(r.values.filledAmount);
  if (!records.some(stale)) return records;
  return records.map((r) =>
    stale(r)
      ? { ...r, values: { ...r.values, filledAmount: Math.round(r.values.filledAmount as number) } }
      : r
  );
}
