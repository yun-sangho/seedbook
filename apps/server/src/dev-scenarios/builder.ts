import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import type {
  GoalItem,
  GoalStage,
  PlantKind,
  PlantProgress,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import {
  GOAL_INCREASE_UNIT,
  type GoalIncreaseValue,
  goalFromIncrease,
  goalIncreaseFields,
} from "@mobile/features/portfolio/utils/goal-presets";
import {
  goalIdOf,
  withOpenGoalIncrease,
  withProgress,
} from "@mobile/features/portfolio/utils/goal-progress";
import {
  type AccountCountry,
  type AccountKind,
  account,
  allocation,
  cash,
  DEFAULT_ACCOUNT_COUNTRY,
  deriveRecordId,
  goal,
  holding,
  parsePatch,
  portfolio,
  RECORDS,
  type RecordDefinition,
  type RecordType,
  type RecordValues,
  rebalancing,
  rebalancingAccount,
  rebalancingOrder,
  rebalancingTask,
  uuidv5,
  wish,
} from "@seedbook/domain";

/**
 * 시나리오 레코드를 레코드 정의(`@seedbook/domain` `RECORDS`)의 타입으로 만든다. 필드 값의 타입은 정의에서
 * 오므로 정의가 바뀌면 시나리오가 타입 검사에서 걸린다. 값 검증·기본값 채우기·번호 매기기는 쓰는 쪽
 * (`seed.ts` → push 와 같은 `applyOp`) 이 한다 — 여기서는 모양만 만든다.
 */

/** 시나리오 레코드 id 의 네임스페이스 (uuidv5). 바꾸지 않는다. */
const SCENARIO_NAMESPACE = "5eedd0c5-7a1e-4c3b-9d2e-6f0a8b1c2d3e";

export interface ScenarioRecord {
  type: RecordType;
  id: string;
  parentId: string | null;
  fields: Record<string, unknown>;
}

/** 시나리오가 쓰는 종목 (DB `Stock` + 마지막 종가). */
/**
 * 원금을 정하지 않은 계좌의 수익률. 앱은 지금 시세로 평가하므로 원금이 시드 때 평가금액과 같으면 시세가 조금만
 * 내려도 손실(비)이 된다 — 비를 뜻하지 않은 시나리오는 이만큼 여유를 둔다.
 */
export const DEFAULT_RETURN_RATE = 0.08;

export interface ScenarioStock {
  market: string;
  ticker: string;
  name: string;
  close: number;
}

export interface ScenarioContext {
  userId: string;
  now: Date;
  stock(ticker: string): ScenarioStock;
}

type Values<D extends RecordDefinition> = Partial<RecordValues<D>>;

/** 보유 종목 — 수량을 직접 주거나, 금액(원)을 주면 종가로 나눠 내림한 수량. */
export type HoldingInput = { ticker: string } & ({ quantity: number } | { amount: number });

export interface AccountInput {
  name: string;
  /** 계좌 나라 (기본 KR). */
  country?: AccountCountry;
  kind?: AccountKind;
  color: string;
  portfolioId?: string | null;
  holdings: HoldingInput[];
  cash?: number;
  /** 원금. `returnRate` 와 함께 쓰지 않는다. 둘 다 없으면 수익률 `DEFAULT_RETURN_RATE`. */
  principal?: number;
  /** 수익률 (예: -0.25). 원금 = 평가금액 / (1 + 수익률). */
  returnRate?: number;
}

export interface ScenarioAccount {
  id: string;
  name: string;
  /** 평가금액 (보유 종목 × 종가 + 예수금). */
  value: number;
  /** 투자원금. */
  principal: number;
  cash: number;
  holdingCount: number;
  /** 연결한 포트폴리오. */
  portfolioId: string | null;
}

export interface AllocationInput {
  ticker: string;
  targetPercent: number;
}

/**
 * 시나리오 한 개의 레코드 목록을 만든다. 하위 레코드는 부모 다음에 넣는다. 계좌는 연결할 포트폴리오보다 먼저
 * 넣어도 된다 (금액을 알아야 식물 목표를 정한다) — 쓰는 쪽이 포트폴리오를 먼저 쓴다.
 */
/**
 * 출발 금액 `base` 에서 최종 목표 `finalGoal` 을 만드는 정한 방식 — 앱의 `goalFromIncrease` 로 그 목표가 그대로
 * 나오는 값. 정수 % 로 나오면 퍼센트, 아니면 만원 단위 금액 (`goalFromIncrease` 가 만원 올림이라 내림한 만원 수면 같다).
 */
export function goalIncreaseFor(base: number, finalGoal: number): GoalIncreaseValue | null {
  if (base <= 0 || finalGoal <= base) return null;
  const percent = Math.round((finalGoal / base - 1) * 100);
  if (goalFromIncrease(base, "percent", percent) === finalGoal) {
    return { mode: "percent", value: percent };
  }
  const amount = Math.floor((finalGoal - base) / GOAL_INCREASE_UNIT);
  return goalFromIncrease(base, "amount", amount) === finalGoal
    ? { mode: "amount", value: amount }
    : null;
}

export class ScenarioRecords {
  readonly records: ScenarioRecord[] = [];

  constructor(
    private readonly scenario: string,
    readonly ctx: ScenarioContext
  ) {}

  /** 시나리오 안에서 고정된 uuid. 사용자를 다시 만들어도 같은 값이다 (사용자가 다르면 행도 다르다). */
  id(key: string): string {
    return uuidv5(SCENARIO_NAMESPACE, `${this.scenario}:${key}`);
  }

  add<D extends RecordDefinition>(
    definition: D,
    input: { id?: string; parentId?: string; fields: Values<D> }
  ): string {
    const parentId = input.parentId ?? null;
    const id =
      input.id ??
      deriveRecordId(definition, {
        parentId: parentId ?? undefined,
        userId: this.ctx.userId,
        fields: input.fields as Record<string, unknown>,
      });
    this.records.push({
      type: definition.type as RecordType,
      id,
      parentId,
      fields: { ...input.fields },
    });
    return id;
  }

  /** `portfolio(key)` 가 만들 포트폴리오의 id — 계좌를 먼저 만들 때 연결에 쓴다. */
  portfolioId(key: string): string {
    return this.id(`portfolio:${key}`);
  }

  /**
   * 포트폴리오 + 목표 비중. 식물(`PlantProgress` 모양, 앱의 성장 계산 그대로)을 같이 주면 진행 중 목표·소원
   * 레코드로 쓴다 — 앱이 저장할 때와 같은 `withProgress`.
   */
  portfolio(
    key: string,
    input: Values<typeof portfolio> & { allocations: AllocationInput[] } & Partial<PlantProgress>
  ): { id: string; allocationIds: Record<string, string> } {
    const {
      allocations,
      goalAmount,
      growthStage,
      goalHistory,
      season,
      plantKind,
      wish: wishText,
      wishHistory,
      fruitGoal,
      stageGoals,
      stageBase,
      ...fields
    } = input;
    const id = this.add(portfolio, { id: this.portfolioId(key), fields });
    const plant: PlantProgress = {
      ...INITIAL_PLANT_PROGRESS,
      ...(goalAmount !== undefined && { goalAmount }),
      ...(growthStage !== undefined && { growthStage }),
      ...(goalHistory !== undefined && { goalHistory }),
      ...(season !== undefined && { season }),
      ...(plantKind !== undefined && { plantKind }),
      ...(wishText !== undefined && { wish: wishText }),
      ...(wishHistory !== undefined && { wishHistory }),
      ...(fruitGoal !== undefined && { fruitGoal }),
      ...(stageGoals !== undefined && { stageGoals }),
      ...(stageBase !== undefined && { stageBase }),
    };
    // 심은 날: 첫 소원을 적은 때, 없으면 이룬 단계마다 열흘씩 거슬러.
    const startedAt =
      plant.wishHistory[0]?.at ??
      new Date(this.ctx.now.getTime() - (plant.growthStage + 1) * 10 * 86_400_000).toISOString();
    let wishCount = 0;
    const empty = { id, goals: [], driftSince: null } as unknown as PortfolioItem;
    const withGoal = withProgress(empty, plant, startedAt, () =>
      this.id(`wish:${key}:${wishCount++}`)
    );
    // 앱이 목표를 정할 때처럼 정한 방식도 적는다 (출발 금액 → 최종 목표).
    const finalGoal = plant.stageGoals.at(-1);
    const increase =
      plant.stageBase !== null && finalGoal !== undefined
        ? goalIncreaseFor(plant.stageBase, finalGoal)
        : null;
    for (const g of withOpenGoalIncrease(withGoal, increase).goals) {
      this.addGoal(id, g);
    }
    const allocationIds: Record<string, string> = {};
    for (const a of allocations) {
      const stock = this.ctx.stock(a.ticker);
      allocationIds[a.ticker] = this.add(allocation, {
        id: this.id(`allocation:${key}:${a.ticker}`),
        parentId: id,
        fields: {
          market: stock.market,
          ticker: stock.ticker,
          name: stock.name,
          targetPercent: a.targetPercent,
        },
      });
    }
    return { id, allocationIds };
  }

  /** 끝난(수확한) 목표 하나와 그 소원들. */
  pastGoal(
    portfolioId: string,
    input: {
      seq: number;
      plantKind: PlantKind;
      stages: GoalStage[];
      /** 심을 때의 평가금액 (원) — 정한 방식(`goalIncreaseFor`)도 이것으로 적는다. */
      startValue: number;
      startedAt: string;
      endedAt: string;
      wishes: Array<{ text: string; writtenAt: string; doneAt: string | null }>;
    }
  ): string {
    const goalId = goalIdOf(portfolioId, input.seq);
    this.addGoal(portfolioId, {
      id: goalId,
      seq: input.seq,
      stages: input.stages,
      startValue: input.startValue,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      plantKind: input.plantKind,
      ...goalIncreaseFields(
        goalIncreaseFor(input.startValue, input.stages.at(-1)?.amount ?? input.startValue)
      ),
      wishes: input.wishes.map((w, i) => ({ id: this.id(`wish:${goalId}:${i}`), ...w })),
    });
    return goalId;
  }

  private addGoal(portfolioId: string, g: GoalItem) {
    const { wishes, id, ...fields } = g;
    this.add(goal, { id, parentId: portfolioId, fields });
    for (const w of wishes) {
      const { id: wishId, ...wishFields } = w;
      this.add(wish, { id: wishId, parentId: id, fields: wishFields });
    }
  }

  /** 계좌 + 보유 종목 + 예수금. 평가금액은 종가로 계산한다 (저장하지 않는다). */
  account(key: string, input: AccountInput): ScenarioAccount {
    const holdings = input.holdings.map((h) => {
      const stock = this.ctx.stock(h.ticker);
      const quantity = "quantity" in h ? h.quantity : Math.floor(h.amount / stock.close);
      return { stock, quantity };
    });
    const cashAmount = input.cash ?? 0;
    const value = holdings.reduce((sum, h) => sum + h.quantity * h.stock.close, cashAmount);
    const principal =
      input.principal ?? Math.round(value / (1 + (input.returnRate ?? DEFAULT_RETURN_RATE)));

    const id = this.add(account, {
      id: this.id(`account:${key}`),
      fields: {
        accountName: input.name,
        country: input.country ?? DEFAULT_ACCOUNT_COUNTRY,
        accountKind: input.kind ?? "general",
        principal,
        color: input.color,
        portfolioId: input.portfolioId ?? null,
      },
    });
    for (const { stock, quantity } of holdings) {
      this.add(holding, {
        id: this.id(`holding:${key}:${stock.ticker}`),
        parentId: id,
        fields: {
          market: stock.market,
          ticker: stock.ticker,
          name: stock.name,
          quantity,
        },
      });
    }
    if (input.cash !== undefined) {
      this.add(cash, {
        id: this.id(`cash:${key}`),
        parentId: id,
        fields: { label: "예수금", amount: cashAmount },
      });
    }
    return {
      id,
      name: input.name,
      value,
      principal,
      cash: cashAmount,
      holdingCount: holdings.length,
      portfolioId: input.portfolioId ?? null,
    };
  }
}

/** 할 일의 주문 (시나리오 입력). 체결 수량·금액·상태를 비우면 열린 주문이다. */
export type RebalancingOrderInput = Values<typeof rebalancingOrder>;

/** 리밸런싱 할 일 — 계좌 줄 아래 포트폴리오 종목 하나 (`hold` 포함, 시나리오 입력). */
export interface RebalancingTaskInput extends Values<typeof rebalancingTask> {
  orders?: RebalancingOrderInput[];
}

export interface RebalancingInput {
  portfolioId: string;
  portfolioName: string;
  account: {
    id: string;
    name: string;
    startCash: number;
    tradableAmount: number;
    applied?: boolean;
  };
  startedAt: string;
  status?: Values<typeof rebalancing>["status"];
  endedAt?: string | null;
  stopReason?: Values<typeof rebalancing>["stopReason"];
  tasks: RebalancingTaskInput[];
}

export function addRebalancing(b: ScenarioRecords, key: string, input: RebalancingInput): string {
  const rebalancingId = b.add(rebalancing, {
    id: b.id(`rebalancing:${key}`),
    fields: {
      portfolioId: input.portfolioId,
      portfolioName: input.portfolioName,
      status: input.status ?? "in_progress",
      startedAt: input.startedAt,
      endedAt: input.endedAt ?? null,
      stopReason: input.stopReason ?? null,
    },
  });
  const accountRowId = b.add(rebalancingAccount, {
    parentId: rebalancingId,
    fields: {
      accountId: input.account.id,
      accountName: input.account.name,
      startCash: input.account.startCash,
      tradableAmount: input.account.tradableAmount,
      applied: input.account.applied ?? false,
    },
  });
  for (const { orders = [], ...task } of input.tasks) {
    const taskId = b.add(rebalancingTask, { parentId: accountRowId, fields: task });
    orders.forEach((order, i) => {
      b.add(rebalancingOrder, {
        id: b.id(`rebalancing:${key}:order:${task.allocationId}:${i}`),
        parentId: taskId,
        fields: order,
      });
    });
  }
  return rebalancingId;
}

const DEFINITIONS = new Map<string, RecordDefinition>(RECORDS.map((d) => [d.type, d]));

/**
 * 레코드 정의로 검증하고 기본값을 채운 레코드 (생성 op 와 같은 규칙, `parsePatch`). 정의와 어긋나는 값이 있으면
 * 던진다 — 정의가 바뀌었는데 시나리오를 고치지 않았다.
 */
export function completeRecords(records: readonly ScenarioRecord[]): ScenarioRecord[] {
  return records.map((record) => {
    const definition = DEFINITIONS.get(record.type);
    if (!definition) throw new Error(`[dev-scenarios] 모르는 레코드 타입: ${record.type}`);
    const { patch, rejected } = parsePatch(definition, record.fields, { op: "create" });
    if (rejected.length > 0) {
      throw new Error(
        `[dev-scenarios] ${record.type} ${record.id}: 정의와 맞지 않는 필드 ${JSON.stringify(rejected)}`
      );
    }
    return { ...record, fields: patch as Record<string, unknown> };
  });
}
