import { defineRecord } from "../define-record";
import { f, shape, UUID_PATTERN } from "../fields";
import { uuidv5 } from "../uuid-v5";

/** 식물 종류. `tree` 는 나무, `fern` 은 보스턴고사리 (둘 다 4단계 꽃 → 열매). 값 추가는 확장 (open enum). */
export const PLANT_KINDS = ["tree", "fern"] as const;

/** 마지막 성장 단계 (씨앗 0 → 꽃 4). 다섯 번째 단계를 이루면 열매가 열린다. */
export const MAX_PLANT_STAGE = 4;

/** 목표 하나의 단계 수 — 새싹·묘목·나무·꽃·열매. 마지막 단계 금액이 그 목표의 금액이다. */
export const GOAL_STAGE_COUNT = MAX_PLANT_STAGE + 1;

/** 목표를 정한 방식 — 지금 금액에 퍼센트(`percent`)나 금액(`amount`)을 더한다. 값 추가는 확장 (open enum). */
export const GOAL_INCREASE_UNITS = ["percent", "amount"] as const;
export type GoalIncreaseUnit = (typeof GOAL_INCREASE_UNITS)[number];

/** 퍼센트로 정할 때 가장 큰 값 (%). 지금 금액의 열한 배까지. */
export const GOAL_INCREASE_MAX_PERCENT = 1000;

/**
 * 목표를 정한 값이 그 종류에 맞는지 — `percent` 는 0 보다 크고 `GOAL_INCREASE_MAX_PERCENT` 이하, `amount` 는 0 보다 큰
 * 원 정수. 모르는 종류는 맞지 않는다.
 */
export function goalIncreaseValid(unit: string, value: number): boolean {
  if (unit === "percent") {
    return Number.isFinite(value) && value > 0 && value <= GOAL_INCREASE_MAX_PERCENT;
  }
  if (unit === "amount") return Number.isSafeInteger(value) && value > 0;
  return false;
}

/** 목표의 단계 하나 — 단계 금액과 이룬 시각 (아직이면 null). */
export const goalStageShape = shape.object({
  amount: f.money({ min: 1 }),
  reachedAt: f.timestamp({ nullable: true }),
});

/**
 * 목표 (`goal`, 표 `portfolio_goal`) — 포트폴리오 하나의 목표 한 건 = 씨앗을 심어 열매를 수확하기까지
 * (새싹 ~ 열매 수확). 포트폴리오의 하위 레코드라 포트폴리오를 지우면 함께 톰스톤(소프트 딜리트)된다.
 *
 * - `seq`: 포트폴리오 안의 순번 (1부터). id = uuidv5(portfolioId, "goal:<seq>") 라 두 기기가 같은 목표를
 *   만들어도 한 줄로 수렴한다.
 * - `stages`: 단계 목표 (최대 다섯, 마지막이 목표 금액). 앞에서부터 차례로 이루고 `reachedAt` 이 찍힌다.
 *   단계(이룬 수)·다음 단계 금액·열매가 열렸는지(다섯 번째를 이룸)는 여기서 계산하고 따로 저장하지 않는다.
 * - `startValue`: 단계 목표를 나눈 출발 금액 (심을 때의 평가금액). 막대는 이 금액 뒤로 늘어난 만큼이다.
 * - `startedAt`: 심은 시각 (목표 시작일). 이 레코드가 생기기 전의 목표는 짐작한 값이거나 null.
 * - `endedAt`: 수확한 시각. null 이면 진행 중 — 포트폴리오마다 진행 중 목표는 하나다.
 * - `plantKind`: 식물 종류. null 이면 화면이 포트폴리오 id 해시로 정한다.
 * - `increaseUnit`·`increaseValue`: 목표를 정한 방식과 그때 적은 값 — `percent` 면 지금 금액에 더할 % (`10` = 10%),
 *   `amount` 면 더할 금액 (원 정수). 종류별 검증은 `goalIncreaseValid` (정의는 넓게 받는다 — 좁히면 깨는 변경).
 *   null 이거나 맞지 않으면 정한 방식을 모른다 (v10 전의 목표). 옛 앱은 목표 금액을 고쳐도 이 값을 그대로 두므로,
 *   화면은 `startValue`·목표 금액과 맞을 때만 쓴다.
 *
 * 이루면 하고 싶은 일은 하위 레코드 `wish` 다.
 */
export const goal = defineRecord({
  type: "goal",
  table: "portfolio_goal",
  parent: { type: "portfolio", column: "portfolioId", onParentDelete: "tombstone" },
  key: { kind: "derived", namespace: "parent", name: "seq" },
  fields: {
    seq: f.int({ min: 1 }),
    stages: f.json(shape.list(goalStageShape, { maxItems: GOAL_STAGE_COUNT })),
    startValue: f.money({ nullable: true, default: null, min: 0 }),
    startedAt: f.timestamp({ nullable: true, default: null }),
    endedAt: f.timestamp({ nullable: true, default: null }),
    plantKind: f.enum(PLANT_KINDS, { nullable: true, default: null }),
    increaseUnit: f.enum(GOAL_INCREASE_UNITS, { nullable: true, default: null }),
    increaseValue: f.decimal({ nullable: true, default: null, min: 0 }),
  },
});

/**
 * 기기 안에서만 쓰던(UUID 가 아닌) 포트폴리오 id 의 목표 id namespace. 그 포트폴리오는 동기화되지 않지만 목표는
 * 레코드 키가 UUID 여야 한다 (예전 수확 기록 id 와 같은 namespace).
 */
const DEVICE_PORTFOLIO_GOAL_NAMESPACE = "3f0d6f0e-6c1b-4b8e-9a43-5e2a7c9d1b60";

/**
 * 목표 id — uuidv5(포트폴리오 id, "goal:<seq>") (정의의 derived 키와 같다). 포트폴리오 id 가 UUID 가 아니면(기기
 * 전용 옛 포트폴리오) 고정 namespace 로 만든다.
 */
export function goalIdFor(portfolioId: string, seq: number): string {
  return UUID_PATTERN.test(portfolioId)
    ? uuidv5(portfolioId, `goal:${seq}`)
    : uuidv5(DEVICE_PORTFOLIO_GOAL_NAMESPACE, `${portfolioId}:goal:${seq}`);
}
