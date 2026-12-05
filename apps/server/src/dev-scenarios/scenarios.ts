import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import type { PlantKind, PlantProgress } from "@mobile/features/portfolio/types/types";
import {
  planStageGoals,
  setSeasonGoal,
  stageStepWeights,
} from "@mobile/features/portfolio/utils/plant-season";
import { settings } from "@seedbook/domain";
import { kstDateString } from "@seedbook/domain/kst";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from "@seedbook/domain/notifications";
import type { SeedAvatarVariant } from "@seedbook/domain/seed-identity/seed-avatar";
import { driftLineId, marketCloseTime } from "@seedbook/domain/v1/drift-since";
import {
  type AccountValueRecord,
  autoRecordId,
  dailyAutoRecordTime,
  type PortfolioValueRecord,
  type TotalValueRecord,
  totalValueRecord,
} from "@seedbook/domain/v1/value-record";
import {
  type AllocationInput,
  addRebalancing,
  type ScenarioAccount,
  type ScenarioContext,
  type ScenarioRecords,
} from "./builder";

/**
 * dev 사용자 시나리오. 시나리오마다 사용자가 따로 있고, 로그인 화면의 "개발용 빠른 로그인" 에서 골라 들어간다
 * (`/api/auth/dev-login`). 시드는 `seed.ts`, 명령은 `pnpm db:seed:reset [이름…]`·`pnpm db:seed:backup <이름>`.
 *
 * 레코드는 `builder.ts` 로 레코드 정의의 타입대로 만들고, 식물 목표는 앱과 같은 계산(`@mobile/features/portfolio/utils/plant-season`)으로 정한다.
 * 보유 수량은 시드할 때의 종가로 맞춘다 — 슬롯 DB 의 종가는 시드 fixture 그대로라 이격·비율이 늘 같다.
 *
 * 새 표·레코드 타입을 만들면 `seed-plan.ts` 에 어느 시나리오가 채우는지(또는 채우지 않는 이유)를 적는다.
 */

/** 저장 방식. `null` 은 아직 고르지 않음 (첫 가입 흐름이 묻는다). */
export type ScenarioStorage = "cloud" | "local" | null;

/**
 * 비중 이탈 알림을 몇째 날에 보냈는지 (`drift_notification_state`). `driftSince` 는 그 알림을 보낸 이탈의 이탈일
 * (KST `YYYY-MM-DD`) — 이탈일 자체는 포트폴리오 기록의 이탈 줄이 정한다.
 */
export interface ScenarioDriftState {
  portfolioId: string;
  driftSince: string | null;
  notifiedDays: number | null;
}

/**
 * `days` 일 전에 기준을 벗어난 포트폴리오 — 그날 장 마감의 “기준 벗어남” 줄과, 그날마다 알렸다는 알림 차례. 서버 장 마감
 * 작업이 쓰는 줄과 같은 id 다.
 */
function driftSeed(
  now: Date,
  portfolio: { id: string; name: string; value: number },
  days: number
): { line: PortfolioValueRecord; state: ScenarioDriftState } {
  const since = kstDateString(daysAgo(now, days));
  return {
    line: {
      id: driftLineId(portfolio.id, since, "drift_started"),
      portfolioId: portfolio.id,
      occurredAt: marketCloseTime(since),
      totalValue: portfolio.value,
      detail: { kind: "drift_started", portfolioName: portfolio.name },
    },
    state: { portfolioId: portfolio.id, driftSince: since, notifiedDays: days },
  };
}

/** 레코드 밖의 서버 상태. */
export interface ScenarioServerState {
  notificationSettings?: NotificationSettings;
  driftStates?: ScenarioDriftState[];
  /** 계좌 기록 (`account_value_record`, cloud 모드는 서버가 매일·행동마다 쓴다). */
  accountRecords?: AccountValueRecord[];
  /** 포트폴리오 기록 (`portfolio_value_record`). */
  portfolioRecords?: PortfolioValueRecord[];
  /** 총액 기록 (`total_value_record`, 하루 한 줄). */
  totalRecords?: TotalValueRecord[];
}

export interface DevScenario {
  name: string;
  /** 빠른 로그인 목록에 보이는 이름. */
  label: string;
  description: string;
  /** 약관에 동의했는지. */
  consented: boolean;
  /** 닉네임·씨앗 아바타를 정했는지. null 이면 가입 단계가 묻는다. */
  profile: { nickname: string; avatar: SeedAvatarVariant } | null;
  storage: ScenarioStorage;
  /**
   * 사용자의 레코드와 서버 상태. `storage` 가 `local` 이면 레코드는 서버에 쓰지 않고 백업 파일
   * (`pnpm db:seed:backup`)로만 낸다 — local 모드의 데이터는 기기에 있다.
   */
  build?(b: ScenarioRecords): ScenarioServerState | undefined;
}

export const DEFAULT_SCENARIO = "dev";

const DAY_MS = 24 * 60 * 60 * 1000;
const WON_UNIT = 10_000;

const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);
const iso = (date: Date) => date.toISOString();
const ceilWon = (amount: number) => Math.ceil(amount / WON_UNIT) * WON_UNIT;

interface PlantInput {
  kind: PlantKind;
  wish: string;
}

/** 씨앗을 심은 식물 (최종 목표 = 지금의 1.5배, 단계 0). 앱이 씨앗을 심을 때와 같은 계산이다. */
function plantedSeed(ctx: ScenarioContext, value: number, plant: PlantInput): PlantProgress {
  return setSeasonGoal(
    {
      ...INITIAL_PLANT_PROGRESS,
      plantKind: plant.kind,
      wish: plant.wish,
      wishHistory: [{ wish: plant.wish, at: iso(daysAgo(ctx.now, 1)) }],
    },
    ceilWon(value * 1.5),
    value
  );
}

/**
 * `base` 원일 때 최종 목표 `finalGoal` 로 심어 지금 `value` 원까지 자란 식물. 단계 목표는 앱이 나누는 대로이고,
 * 지금 금액이 넘은 단계까지 자랐다 (단계마다 열흘).
 */
function grownPlant(
  ctx: ScenarioContext,
  value: number,
  plant: PlantInput & { base: number; finalGoal: number }
): PlantProgress {
  const planted = { ...INITIAL_PLANT_PROGRESS, plantKind: plant.kind };
  const stageGoals = planStageGoals(planted, plant.finalGoal, plant.base);
  // 마지막(꽃, 목표 달성) 목표 전까지, 지금 금액이 넘은 단계만큼 자랐다.
  const reached = stageGoals.slice(0, -1).filter((goal) => goal <= value);
  const growthStage = reached.length as PlantProgress["growthStage"];
  return {
    ...planted,
    wish: plant.wish,
    wishHistory: plant.wish
      ? [{ wish: plant.wish, at: iso(daysAgo(ctx.now, 10 * (growthStage + 1))) }]
      : [],
    stageGoals,
    stageBase: plant.base,
    growthStage,
    goalHistory: reached.map((amount, i) => ({
      amount,
      reachedAt: iso(daysAgo(ctx.now, 10 * (growthStage - i))),
    })),
    goalAmount: stageGoals[growthStage] ?? null,
  };
}

/**
 * 단계 2 까지 자랐고 다음 단계 목표의 `ratio` 만큼 온 식물. 단계 목표 누적 비중(15·35·65%)으로 다음 목표가
 * `value / ratio` 가 되는 최종 목표를 고른다 (만원 올림이라 조금 다를 수 있다).
 */
function nearGoalPlant(
  ctx: ScenarioContext,
  value: number,
  plant: PlantInput & { ratio: number }
): PlantProgress {
  const base = Math.round(value * 0.8);
  const nextGoal = value / plant.ratio;
  const finalGoal = ceilWon(base + (nextGoal - base) / 0.65);
  return grownPlant(ctx, value, { ...plant, base, finalGoal });
}

/**
 * 단계 2 까지 이룬 뒤 시세가 내려 지금 `value` 원이 마지막으로 이룬 단계 금액보다 `drop` 만큼(비율) 아래인 식물 —
 * 마지막으로 이룬 단계보다 내려가 비가 온다 (`plantRain`). 이룬 단계 금액은 만원 올림이라 `drop` 보다 조금 더 내려가 있다.
 */
function fallenPlant(
  ctx: ScenarioContext,
  value: number,
  plant: PlantInput & { drop: number }
): PlantProgress {
  const reachedAmount = value / (1 - plant.drop);
  const base = Math.round(reachedAmount * 0.7);
  const weights = stageStepWeights(plant.kind);
  const total = weights.reduce((sum, w) => sum + w, 0);
  const twoSteps = ((weights[0] ?? 0) + (weights[1] ?? 0)) / total;
  const finalGoal = ceilWon(base + (reachedAmount - base) / twoSteps);
  const stageGoals = planStageGoals(
    { ...INITIAL_PLANT_PROGRESS, plantKind: plant.kind },
    finalGoal,
    base
  );
  const reached = stageGoals.slice(0, 2);
  return {
    ...INITIAL_PLANT_PROGRESS,
    plantKind: plant.kind,
    wish: plant.wish,
    wishHistory: plant.wish ? [{ wish: plant.wish, at: iso(daysAgo(ctx.now, 30)) }] : [],
    stageGoals,
    stageBase: base,
    growthStage: 2,
    goalHistory: reached.map((amount, i) => ({
      amount,
      reachedAt: iso(daysAgo(ctx.now, 20 - 10 * i)),
    })),
    goalAmount: stageGoals[2] ?? null,
  };
}

/** 단계 2 쯤 자란 식물 (지금 금액이 출발의 1.6배, 최종 목표는 2.5배). */
const midPlant = (ctx: ScenarioContext, value: number, plant: PlantInput) =>
  grownPlant(ctx, value, {
    ...plant,
    base: Math.round(value / 1.6),
    finalGoal: ceilWon((value / 1.6) * 2.5),
  });

/**
 * 어제까지 `days` 일 동안의 기록 — 매일 23:59 자동 반영 한 줄씩 (주말 포함, 서버 작업과 같다), 총액 기록도 하루 한 줄. 지금 금액에서 거꾸로 하루
 * 0.3% 씩 낮추고 조금 흔든다 (목록에 변화가 보이게). 예수금은 그대로다. 열흘 전에는 첫 계좌의 예수금을 10만원 더한
 * 사용자 행동 한 줄을 넣는다.
 */
function valueHistory(
  ctx: ScenarioContext,
  accounts: ScenarioAccount[],
  portfolioNames: Record<string, string>,
  days: number,
  recordId: (key: string) => string
): {
  accountRecords: AccountValueRecord[];
  portfolioRecords: PortfolioValueRecord[];
  totalRecords: TotalValueRecord[];
} {
  const accountRecords: AccountValueRecord[] = [];
  const portfolioRecords: PortfolioValueRecord[] = [];
  const totalRecords: TotalValueRecord[] = [];
  const principal = accounts.reduce((sum, account) => sum + account.principal, 0);
  const portfolioName = (id: string | null) => (id ? (portfolioNames[id] ?? null) : null);
  for (let back = days; back >= 1; back -= 1) {
    const date = kstDateString(daysAgo(ctx.now, back));
    const occurredAt = dailyAutoRecordTime(date);
    const factor = 1 - 0.003 * back + 0.01 * Math.sin(back);
    const portfolioTotals = new Map<string, number>();
    let dayTotal = 0;
    for (const account of accounts) {
      const totalValue = Math.round((account.value - account.cash) * factor) + account.cash;
      dayTotal += totalValue;
      accountRecords.push({
        id: autoRecordId(account.id, date),
        accountId: account.id,
        occurredAt,
        totalValue,
        detail: {
          kind: "auto",
          accountName: account.name,
          portfolioName: portfolioName(account.portfolioId),
        },
      });
      if (account.portfolioId) {
        portfolioTotals.set(
          account.portfolioId,
          (portfolioTotals.get(account.portfolioId) ?? 0) + totalValue
        );
      }
    }
    for (const [portfolioId, totalValue] of portfolioTotals) {
      if (totalValue === 0) continue;
      portfolioRecords.push({
        id: autoRecordId(portfolioId, date),
        portfolioId,
        occurredAt,
        totalValue,
        detail: { kind: "auto", portfolioName: portfolioName(portfolioId) ?? "" },
      });
    }
    totalRecords.push(
      totalValueRecord(date, occurredAt, { investments: { value: dayTotal, principal } })
    );
  }

  const first = accounts[0];
  if (first && days >= 10) {
    const changedAt = new Date(daysAgo(ctx.now, 10).getTime());
    changedAt.setUTCHours(5, 14, 0, 0);
    const day = accountRecords.find(
      (r) => r.id === autoRecordId(first.id, kstDateString(changedAt))
    );
    accountRecords.push({
      id: recordId("value-record:cash"),
      accountId: first.id,
      occurredAt: changedAt.toISOString(),
      totalValue: (day?.totalValue ?? first.value) - 100_000,
      detail: {
        kind: "cash_changed",
        name: "예수금",
        before: first.cash - 100_000,
        after: first.cash,
        accountName: first.name,
        portfolioName: portfolioName(first.portfolioId),
      },
    });
  }
  return { accountRecords, portfolioRecords, totalRecords };
}

/** 목표 비중대로 산 보유 종목 (금액 → 종가로 나눠 내림). */
const holdingsAt = (total: number, weights: AllocationInput[]) =>
  weights.map((a) => ({ ticker: a.ticker, amount: (total * a.targetPercent) / 100 }));

const STARTER: AllocationInput[] = [
  { ticker: "379800", targetPercent: 60 },
  { ticker: "305080", targetPercent: 40 },
];
const BALANCED: AllocationInput[] = [
  { ticker: "379800", targetPercent: 50 },
  { ticker: "305080", targetPercent: 30 },
  { ticker: "0072R0", targetPercent: 20 },
];
/** `BALANCED` 목표에서 크게 벗어난 실제 비중 (+20 / -10 / -10 %p). */
const BALANCED_DRIFTED: AllocationInput[] = [
  { ticker: "379800", targetPercent: 70 },
  { ticker: "305080", targetPercent: 20 },
  { ticker: "0072R0", targetPercent: 10 },
];

const avatar = (
  form: SeedAvatarVariant["form"],
  leaves: SeedAvatarVariant["leaves"],
  color: SeedAvatarVariant["color"]
): SeedAvatarVariant => ({ form, leaves, color });

/** 첫 화분 하나 + 목표 비중대로 산 계좌 하나. 식물은 `plant(value)` 가 정한다. */
function starterGarden(
  b: ScenarioRecords,
  plant: (value: number) => Partial<PlantProgress>
): { portfolioId: string; value: number } {
  const portfolioId = b.portfolioId("pot");
  const { value } = b.account("isa", {
    name: "ISA 계좌",
    kind: "isa",
    color: "#60a5fa",
    portfolioId,
    cash: 50_000,
    holdings: holdingsAt(10_000_000, STARTER),
  });
  b.portfolio("pot", {
    name: "첫 화분",
    color: "#3b82f6",
    driftMode: "relative",
    driftThresholdPercent: 20,
    ...plant(value),
    allocations: STARTER,
  });
  return { portfolioId, value };
}

/** 예전 dev 사용자 — 여러 모양의 계좌·포트폴리오를 모두 가진다. */
const DEV_USER: DevScenario = {
  name: "dev",
  label: "기존 dev 사용자",
  description:
    "목표에 가까운 계좌·크게 벗어난 계좌·포트폴리오 밖 종목 계좌·예수금만 있는 계좌·연결 안 된 계좌·계좌 없는 포트폴리오",
  consented: true,
  profile: { nickname: "개발자", avatar: avatar("sprout", 2, "green") },
  storage: "cloud",
  build(b) {
    const stableId = b.portfolioId("stable");
    const growthId = b.portfolioId("growth");
    b.portfolio("stable", {
      name: "안정형",
      color: "#3b82f6",
      driftMode: "absolute",
      driftThresholdPercent: 5,
      allocations: [
        { ticker: "379800", targetPercent: 20 },
        { ticker: "305080", targetPercent: 12 },
        { ticker: "357870", targetPercent: 20 },
        { ticker: "365780", targetPercent: 12 },
        { ticker: "294400", targetPercent: 10 },
        { ticker: "283580", targetPercent: 10 },
        { ticker: "0072R0", targetPercent: 16 },
      ],
    });
    b.portfolio("growth", {
      name: "성장형",
      color: "#ef4444",
      driftMode: "relative",
      driftThresholdPercent: 20,
      allocations: [
        { ticker: "379800", targetPercent: 35 },
        { ticker: "133690", targetPercent: 35 },
        { ticker: "294400", targetPercent: 20 },
        { ticker: "0072R0", targetPercent: 10 },
      ],
    });
    b.portfolio("dividend", {
      name: "배당형",
      color: "#16a34a",
      driftMode: "absolute",
      driftThresholdPercent: 5,
      allocations: [
        { ticker: "458730", targetPercent: 50 },
        { ticker: "357870", targetPercent: 50 },
      ],
    });
    const accounts = [
      b.account("isa", {
        name: "ISA 계좌",
        kind: "isa",
        color: "#60a5fa",
        portfolioId: stableId,
        principal: 26_000_000,
        cash: 300_000,
        holdings: [
          { ticker: "379800", quantity: 271 },
          { ticker: "305080", quantity: 292 },
          { ticker: "357870", quantity: 100 },
          { ticker: "365780", quantity: 43 },
          { ticker: "294400", quantity: 28 },
          { ticker: "283580", quantity: 217 },
          { ticker: "0072R0", quantity: 394 },
        ],
      }),
      b.account("pension", {
        name: "연금저축 계좌",
        kind: "pension",
        color: "#22c55e",
        portfolioId: stableId,
        principal: 17_000_000,
        cash: 500_000,
        holdings: [
          { ticker: "379800", quantity: 282 },
          { ticker: "305080", quantity: 203 },
          { ticker: "357870", quantity: 31 },
          { ticker: "365780", quantity: 28 },
          { ticker: "294400", quantity: 24 },
          { ticker: "283580", quantity: 153 },
          { ticker: "0072R0", quantity: 102 },
        ],
      }),
      b.account("irp", {
        name: "IRP 계좌",
        kind: "irp",
        color: "#a855f7",
        portfolioId: growthId,
        principal: 13_000_000,
        cash: 1_500_000,
        holdings: [
          { ticker: "379800", quantity: 218 },
          { ticker: "133690", quantity: 25 },
          { ticker: "294400", quantity: 28 },
          { ticker: "411060", quantity: 61 },
        ],
      }),
      b.account("cash-only", {
        name: "일반 투자 계좌",
        color: "#facc15",
        portfolioId: growthId,
        principal: 5_000_000,
        cash: 5_000_000,
        holdings: [],
      }),
      b.account("unlinked", {
        name: "일반 투자 계좌 2",
        color: "#f87171",
        principal: 7_000_000,
        cash: 800_000,
        holdings: [
          { ticker: "005930", quantity: 20 },
          { ticker: "000660", quantity: 3 },
        ],
      }),
    ];
    return valueHistory(
      b.ctx,
      accounts,
      { [stableId]: "안정형", [growthId]: "성장형" },
      30,
      (key) => b.id(key)
    );
  },
};

export const DEV_SCENARIOS: readonly DevScenario[] = [
  DEV_USER,
  {
    name: "new-user",
    label: "막 가입 (약관 동의 전)",
    description: "카카오로 막 가입한 계정. 약관 동의 화면부터 시작한다.",
    consented: false,
    profile: null,
    storage: null,
  },
  {
    name: "consented",
    label: "약관 동의 후 (가입 흐름 전)",
    description: "약관에만 동의했다. 닉네임 → 저장 방식의 첫 가입 흐름이 처음부터 뜬다.",
    consented: true,
    profile: null,
    storage: null,
  },
  {
    name: "empty-pot",
    label: "빈 화분",
    description: "포트폴리오(종목·비중)와 연결 계좌만 있고 씨앗(목표)은 아직 심지 않았다.",
    consented: true,
    profile: { nickname: "빈화분", avatar: avatar("pot", 1, "sun") },
    storage: "cloud",
    build(b) {
      starterGarden(b, () => ({}));
      return undefined;
    },
  },
  {
    name: "seed-planted",
    label: "씨앗만 심음",
    description: "첫 화분에 씨앗을 심었다 (최종 목표 = 지금의 1.5배, 단계 0).",
    consented: true,
    profile: { nickname: "새싹", avatar: avatar("seed", 1, "green") },
    storage: "cloud",
    build(b) {
      starterGarden(b, (value) => plantedSeed(b.ctx, value, { kind: "tree", wish: "내 집 마련" }));
      return undefined;
    },
  },
  {
    name: "near-goal",
    label: "목표 도달 직전",
    description:
      "단계 2 식물이 다음 단계 목표의 98% 에 왔다. 지난 목표(수확)가 하나 있다 (두 번째 목표).",
    consented: true,
    profile: { nickname: "열매", avatar: avatar("sprout", 3, "coral") },
    storage: "cloud",
    build(b) {
      const { portfolioId } = starterGarden(b, (value) => ({
        ...nearGoalPlant(b.ctx, value, {
          kind: "fern",
          wish: "가족 여행",
          ratio: 0.98,
        }),
        season: 2,
      }));
      const harvestedAt = daysAgo(b.ctx.now, 40);
      // 지난 목표 하나 (첫 번째 목표, 200만원에서 +300% 로 정해 네 단계를 다 이뤄 수확함).
      const pastStart = 2_000_000;
      const goals = planStageGoals(
        { ...INITIAL_PLANT_PROGRESS, plantKind: "tree" },
        8_000_000,
        pastStart
      ).map((amount, i, all) => ({
        amount,
        reachedAt: iso(daysAgo(harvestedAt, 10 * (all.length - 1 - i))),
      }));
      b.pastGoal(portfolioId, {
        seq: 1,
        plantKind: "tree",
        stages: goals,
        startValue: pastStart,
        startedAt: iso(daysAgo(harvestedAt, 60)),
        endedAt: iso(harvestedAt),
        wishes: [
          {
            text: "비상금 모으기",
            writtenAt: iso(daysAgo(harvestedAt, 60)),
            doneAt: iso(daysAgo(harvestedAt, -1)),
          },
        ],
      });
      return undefined;
    },
  },
  {
    name: "drifting",
    label: "비중 이탈 7·14·28일째",
    description:
      "기준을 크게 벗어난 화분 세 개. 포트폴리오 기록에 7·14·28일 전 '기준 벗어남' 줄이 있어 세 단계로 시들고, 알림은 그날마다 보낸 것으로 두었다. 알림 설정을 바꿔 두었다(매주 다시, 28일째 화분은 끔).",
    consented: true,
    profile: { nickname: "시든잎", avatar: avatar("sprout", 1, "olive") },
    storage: "cloud",
    build(b) {
      const now = b.ctx.now;
      const driftStates: ScenarioDriftState[] = [];
      const portfolioRecords: PortfolioValueRecord[] = [];
      const ids: string[] = [];
      for (const [i, days] of [7, 14, 28].entries()) {
        const key = `drift-${days}`;
        const portfolioId = b.portfolioId(key);
        const { value } = b.account(key, {
          name: `${days}일째 계좌`,
          color: ["#60a5fa", "#a855f7", "#f87171"][i] ?? "#60a5fa",
          portfolioId,
          cash: 50_000,
          holdings: holdingsAt(10_000_000 * (i + 1), BALANCED_DRIFTED),
        });
        b.portfolio(key, {
          name: `${days}일째 이탈`,
          color: ["#3b82f6", "#8b5cf6", "#ef4444"][i] ?? "#3b82f6",
          driftMode: "absolute",
          driftThresholdPercent: 5,
          ...midPlant(b.ctx, value, { kind: i === 1 ? "fern" : "tree", wish: "" }),
          allocations: BALANCED,
        });
        ids.push(portfolioId);
        const seed = driftSeed(now, { id: portfolioId, name: `${days}일째 이탈`, value }, days);
        portfolioRecords.push(seed.line);
        driftStates.push(seed.state);
      }
      return {
        notificationSettings: {
          ...DEFAULT_NOTIFICATION_SETTINGS,
          driftRepeat: "weekly",
          mutedPortfolioIds: ids.slice(-1),
        },
        driftStates,
        portfolioRecords,
      };
    },
  },
  {
    name: "drift-relative",
    label: "비례 기준 (벗어남·안)",
    description:
      "기준을 '목표에 비례해서' 로 정한 화분 둘 — 하나는 ±15% 기준을 벗어났고(목표보다 +40%·-33%·-50%) 하나는 목표 비중대로 사 ±25% 기준 안이다 (dev 는 실시간 시세라 종가 fixture 와 달라져도 안에 머물게 여유를 둔다). 종목 줄이 % 로 보인다.",
    consented: true,
    profile: { nickname: "비례", avatar: avatar("sprout", 2, "sky") },
    storage: "cloud",
    build(b) {
      const pots = [
        {
          key: "relative-off",
          name: "비례 기준 벗어남",
          holdings: BALANCED_DRIFTED,
          threshold: 15,
          color: "#f59e0b",
        },
        {
          key: "relative-ok",
          name: "비례 기준 안",
          holdings: BALANCED,
          threshold: 25,
          color: "#10b981",
        },
      ];
      for (const pot of pots) {
        const portfolioId = b.portfolioId(pot.key);
        const { value } = b.account(pot.key, {
          name: `${pot.name} 계좌`,
          color: pot.color,
          portfolioId,
          cash: 50_000,
          holdings: holdingsAt(10_000_000, pot.holdings),
        });
        b.portfolio(pot.key, {
          name: pot.name,
          color: pot.color,
          driftMode: "relative",
          driftThresholdPercent: pot.threshold,
          ...midPlant(b.ctx, value, { kind: "tree", wish: "" }),
          allocations: BALANCED,
        });
      }
      return undefined;
    },
  },
  {
    name: "rain",
    label: "시세 하락 (비)",
    description:
      "한 화분에 연결한 계좌 둘이 원금보다 -10%·-25% — 비가 가장 세게 온다. 비중은 기준 안이다.",
    consented: true,
    profile: { nickname: "우산", avatar: avatar("seed", 2, "sky") },
    storage: "cloud",
    build(b) {
      const portfolioId = b.portfolioId("pot");
      const first = b.account("isa", {
        name: "ISA 계좌",
        kind: "isa",
        color: "#60a5fa",
        portfolioId,
        cash: 50_000,
        returnRate: -0.1,
        holdings: holdingsAt(8_000_000, BALANCED),
      });
      const second = b.account("pension", {
        name: "연금저축 계좌",
        kind: "pension",
        color: "#22c55e",
        portfolioId,
        cash: 50_000,
        returnRate: -0.25,
        holdings: holdingsAt(4_000_000, BALANCED),
      });
      b.portfolio("pot", {
        name: "비 맞는 화분",
        color: "#0ea5e9",
        driftMode: "absolute",
        driftThresholdPercent: 5,
        ...midPlant(b.ctx, first.value + second.value, {
          kind: "tree",
          wish: "",
        }),
        allocations: BALANCED,
      });
      return undefined;
    },
  },
  {
    name: "plant-conditions",
    label: "식물 상태 모두 (시듦·비)",
    description:
      "시듦과 비의 모든 경우를 화분 하나씩: 맑음 · 이탈 7·14·28일(시들기 시작·시들해요·많이 시듦) · 이룬 단계보다 -10%·-30%(비·많은 비) · 계좌 손실 -8%·-30%(비·많은 비) · 이탈 14일 + 계좌 손실(둘 다). 이탈일은 포트폴리오 기록의 '기준 벗어남' 줄이다.",
    consented: true,
    profile: { nickname: "날씨", avatar: avatar("sprout", 2, "sky") },
    storage: "cloud",
    build(b) {
      const now = b.ctx.now;
      const driftStates: ScenarioDriftState[] = [];
      const portfolioRecords: PortfolioValueRecord[] = [];
      const pots: Array<{
        key: string;
        name: string;
        /** 이탈한 지 며칠 (기준을 벗어난 비중으로 산다). */
        driftDays?: number;
        /** 계좌 수익률 (음수면 원금 아래 — 비). */
        returnRate?: number;
        /** 마지막으로 이룬 단계보다 내려간 비율 (비). */
        drop?: number;
      }> = [
        { key: "clear", name: "맑음" },
        { key: "wilt-7", name: "시들기 시작 (이탈 7일)", driftDays: 7 },
        { key: "wilt-14", name: "시들해요 (이탈 14일)", driftDays: 14 },
        { key: "wilt-28", name: "많이 시듦 (이탈 28일)", driftDays: 28 },
        { key: "rain-step", name: "비 (단계보다 -10%)", drop: 0.1 },
        { key: "rain-step-heavy", name: "많은 비 (단계보다 -30%)", drop: 0.3 },
        { key: "rain-loss", name: "비 (계좌 -8%)", returnRate: -0.08 },
        { key: "rain-loss-heavy", name: "많은 비 (계좌 -30%)", returnRate: -0.3 },
        { key: "both", name: "시듦 + 비 (이탈 14일·계좌 -30%)", driftDays: 14, returnRate: -0.3 },
      ];
      for (const [i, pot] of pots.entries()) {
        const portfolioId = b.portfolioId(pot.key);
        const drifting = pot.driftDays !== undefined;
        const { value } = b.account(pot.key, {
          name: `${pot.name} 계좌`,
          color: "#60a5fa",
          portfolioId,
          cash: 50_000,
          ...(pot.returnRate !== undefined && { returnRate: pot.returnRate }),
          holdings: holdingsAt(5_000_000 + 1_000_000 * i, drifting ? BALANCED_DRIFTED : BALANCED),
        });
        const kind: PlantKind = i % 2 === 0 ? "tree" : "fern";
        b.portfolio(pot.key, {
          name: pot.name,
          color: "#0ea5e9",
          driftMode: "absolute",
          driftThresholdPercent: 5,
          ...(pot.drop !== undefined
            ? fallenPlant(b.ctx, value, { kind, wish: "", drop: pot.drop })
            : midPlant(b.ctx, value, { kind, wish: "" })),
          allocations: BALANCED,
        });
        if (pot.driftDays !== undefined) {
          const seed = driftSeed(now, { id: portfolioId, name: pot.name, value }, pot.driftDays);
          portfolioRecords.push(seed.line);
          driftStates.push(seed.state);
        }
      }
      return { driftStates, portfolioRecords };
    },
  },
  {
    name: "rebalancing",
    label: "리밸런싱 진행 중",
    description:
      "기준을 벗어난 계좌의 리밸런싱을 이틀 전에 시작했다: 매도 1건 체결, 매수 1건 주문, 매수 1건 대기. 끝난 기록 3개 (계좌에 반영해 완료·남은 매매를 두고 중단·지운 계좌). 화면 설정(정렬)도 바꿔 두었다.",
    consented: true,
    profile: { nickname: "균형", avatar: avatar("pot", 2, "mint") },
    storage: "cloud",
    build(b) {
      const now = b.ctx.now;
      const portfolioId = b.portfolioId("pot");
      const total = 20_000_000;
      const accountName = "ISA 계좌";
      const { id: accountId, value } = b.account("isa", {
        name: accountName,
        kind: "isa",
        color: "#60a5fa",
        portfolioId,
        cash: 100_000,
        holdings: holdingsAt(total, BALANCED_DRIFTED),
      });
      const portfolioName = "균형형";
      const { allocationIds } = b.portfolio("pot", {
        name: portfolioName,
        color: "#14b8a6",
        driftMode: "absolute",
        driftThresholdPercent: 5,
        ...midPlant(b.ctx, value, { kind: "tree", wish: "" }),
        allocations: BALANCED,
      });
      const startedAt = iso(daysAgo(now, 2));
      const targetOf = (ticker: string) =>
        BALANCED.find((x) => x.ticker === ticker)?.targetPercent ?? 0;
      const driftedQuantity = (ticker: string, accountTotal: number) =>
        Math.floor(
          (accountTotal * (BALANCED_DRIFTED.find((x) => x.ticker === ticker)?.targetPercent ?? 0)) /
            100 /
            b.ctx.stock(ticker).close
        );
      /**
       * 할 일 한 줄 — 시작 스냅샷(목표·보유 수량·종가) + 주문. `filled` 면 권장 수량을 종가로 다 체결한 주문,
       * `ordered` 면 열린 주문, `pending` 이면 주문 없음. 사고팔 것이 없으면 `hold`.
       */
      const task = (
        ticker: string,
        action: "buy" | "sell" | "hold",
        amount: number,
        at: string,
        state: "filled" | "ordered" | "pending",
        options: { accountTotal: number; applied?: boolean }
      ) => {
        const stock = b.ctx.stock(ticker);
        const quantity = action === "hold" ? 0 : Math.floor(amount / stock.close);
        const orderedAt = at;
        return {
          allocationId: allocationIds[ticker] as string,
          market: stock.market,
          ticker: stock.ticker,
          name: stock.name,
          targetPercent: targetOf(ticker),
          startQuantity: driftedQuantity(ticker, options.accountTotal),
          action,
          amount: action === "hold" ? 0 : amount,
          price: stock.close,
          quantity,
          priceAsOf: at,
          priceKind: "close" as const,
          resultPrice: options.applied ? stock.close : null,
          orders:
            state === "pending" || action === "hold"
              ? []
              : [
                  state === "filled"
                    ? {
                        quantity,
                        price: stock.close,
                        filledQuantity: quantity,
                        filledAmount: quantity * stock.close,
                        status: "filled" as const,
                        orderedAt,
                      }
                    : { quantity, price: stock.close, status: "open" as const, orderedAt },
                ],
        };
      };
      // 목표와 실제의 차이 (BALANCED_DRIFTED − BALANCED) 만큼 사고판다.
      addRebalancing(b, "isa", {
        portfolioId,
        portfolioName,
        account: { id: accountId, name: accountName, startCash: 100_000, tradableAmount: 100_000 },
        startedAt,
        tasks: [
          task("379800", "sell", total * 0.2, startedAt, "filled", { accountTotal: total }),
          task("305080", "buy", total * 0.1, startedAt, "ordered", { accountTotal: total }),
          task("0072R0", "buy", total * 0.1, startedAt, "pending", { accountTotal: total }),
        ],
      });
      // 완료 기록 — 계좌에 반영해 끝낸 것, 남은 매매를 두고 중단한 것, 지금은 지운 계좌의 것.
      const doneStart = iso(daysAgo(now, 33));
      const doneTotal = 15_000_000;
      const applied = { accountTotal: doneTotal, applied: true };
      addRebalancing(b, "done", {
        portfolioId,
        portfolioName,
        account: {
          id: accountId,
          name: accountName,
          startCash: 100_000,
          tradableAmount: 100_000,
          applied: true,
        },
        startedAt: doneStart,
        status: "completed",
        endedAt: iso(daysAgo(now, 31)),
        tasks: [
          task("379800", "sell", 1_500_000, doneStart, "filled", applied),
          task("305080", "buy", 900_000, doneStart, "filled", applied),
          task("0072R0", "buy", 600_000, doneStart, "filled", applied),
        ],
      });
      const stoppedStart = iso(daysAgo(now, 80));
      const stopped = { accountTotal: 12_000_000 };
      addRebalancing(b, "stopped", {
        portfolioId,
        portfolioName,
        account: { id: accountId, name: accountName, startCash: 50_000, tradableAmount: 50_000 },
        startedAt: stoppedStart,
        status: "stopped",
        endedAt: iso(daysAgo(now, 76)),
        stopReason: "user",
        tasks: [
          task("379800", "sell", 800_000, stoppedStart, "filled", stopped),
          task("305080", "hold", 0, stoppedStart, "pending", stopped),
          task("0072R0", "buy", 700_000, stoppedStart, "pending", stopped),
        ],
      });
      const oldStart = iso(daysAgo(now, 150));
      const old = { accountTotal: 8_000_000 };
      addRebalancing(b, "deleted-account", {
        portfolioId,
        portfolioName,
        // 지금은 지운 계좌 — 기록에는 시작할 때의 이름이 남는다.
        account: {
          id: b.id("account:deleted"),
          name: "옛 일반 계좌",
          startCash: 30_000,
          tradableAmount: 30_000,
        },
        startedAt: oldStart,
        status: "completed",
        endedAt: iso(daysAgo(now, 149)),
        tasks: [
          task("305080", "sell", 500_000, oldStart, "filled", old),
          task("379800", "buy", 500_000, oldStart, "filled", old),
          task("0072R0", "hold", 0, oldStart, "pending", old),
        ],
      });
      b.add(settings, {
        fields: {
          holdingsSortOption: "nameAsc",
          rebalancingTaskSort: "evalDesc",
          rebalancingCollapsedSections: ["filled"],
        },
      });
      return undefined;
    },
  },
  {
    name: "local",
    label: "local 모드",
    description:
      "저장 방식으로 '이 기기에만' 을 골랐다. 서버에는 데이터가 없다 — `pnpm db:seed:backup local` 파일을 설정 > 데이터 가져오기로 넣는다.",
    consented: true,
    profile: { nickname: "내기기", avatar: avatar("seed", 3, "lavender") },
    storage: "local",
    build(b) {
      starterGarden(b, (value) => plantedSeed(b.ctx, value, { kind: "fern", wish: "노트북 사기" }));
      return undefined;
    },
  },
];

export function findScenario(name: string): DevScenario | null {
  return DEV_SCENARIOS.find((s) => s.name === name) ?? null;
}
