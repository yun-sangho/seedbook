import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalIncreaseLabel, goalRemainingText } from "@mobile/features/portfolio/utils/goal-labels";
import {
  type GoalIncreaseValue,
  storedGoalIncrease,
} from "@mobile/features/portfolio/utils/goal-presets";
import { openGoalOf } from "@mobile/features/portfolio/utils/goal-progress";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import {
  PLANT_KINDS,
  PLANT_STAGES,
  type PlantKind,
  type PlantOptions,
  POT_COLOR_IDS,
  type PotColor,
  plantStageName,
} from "../plant-3d/plant-options";

/**
 * 정원 홈의 순수 계산: 포트폴리오 식물 → 3D 옵션·목록 행, 포커스 상태 전환, 성장 감지.
 */

/** 문자열 → 32비트 해시 (FNV-1a). 포트폴리오마다 화분 색·잎 배치를 고정하는 데 쓴다. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 포트폴리오의 화분 색. 같은 포트폴리오는 기기·새로고침과 관계없이 같은 색이다. */
export function potForPortfolio(portfolioId: string): PotColor {
  return POT_COLOR_IDS[hashString(portfolioId) % POT_COLOR_IDS.length] ?? "terracotta";
}

/**
 * 포트폴리오의 식물 종류 (나무·고사리). 포트폴리오 id 는 씨앗을 심을 때(포트폴리오를 만들 때) 무작위로
 * 정해지므로 종류도 그때 무작위로 정해지고, 이후로는 기기·새로고침과 관계없이 같다. 화분 색과 따로
 * 정해지도록 해시에 접두사를 붙인다.
 */
export function kindForPortfolio(portfolioId: string): PlantKind {
  return PLANT_KINDS[hashString(`kind:${portfolioId}`) % PLANT_KINDS.length] ?? "tree";
}

/**
 * 화면에 그릴 식물 종류 — 고른 종류가 이 앱이 그릴 수 있는 것이면 그것, 아니면(고르지 않았거나 새 앱이 더한
 * 종류) 포트폴리오마다 정해진 종류 (`kindForPortfolio`).
 */
export function shownPlantKind(kind: string | null, portfolioId: string): PlantKind {
  return kind !== null && (PLANT_KINDS as readonly string[]).includes(kind)
    ? (kind as PlantKind)
    : kindForPortfolio(portfolioId);
}

/**
 * 포트폴리오 식물의 종류 — 진행 중 목표(없으면 가장 최근 목표)를 심을 때 고른 종류, 고르지 않았으면
 * `kindForPortfolio`.
 */
export function plantKindOf(portfolio: Pick<PortfolioItem, "id" | "goals">): PlantKind {
  const goal = openGoalOf(portfolio) ?? portfolio.goals.at(-1) ?? null;
  return shownPlantKind(goal?.plantKind ?? null, portfolio.id);
}

/** 3D 식물 옵션. */
export function gardenPlantOptions(plant: PortfolioPlantView): PlantOptions {
  return {
    stage: PLANT_STAGES[plant.stage],
    rain: plant.rain,
    wilt: plant.wilt,
    ripe: plant.ripe,
    empty: plant.empty,
    needsRebalance: plant.rebalancing === "needs-rebalancing",
    pot: potForPortfolio(plant.portfolioId),
    seed: hashString(plant.portfolioId) % 1000,
    kind: plant.kind,
  };
}

/**
 * 단계 이름 — 나무는 씨앗·새싹·묘목·나무, 고사리는 씨앗·새순·어린 잎·고사리, 4단계는 둘 다 꽃.
 * 목표가 없는 포트폴리오(`empty`)는 단계 대신 "아직 설정된 목표가 없어요" 한 줄.
 */
export function plantStageLabel(
  kind: PlantKind,
  stage: PortfolioPlantView["stage"],
  empty = false
): string {
  if (empty) return m.portfolios_plant_no_goal();
  return plantStageName(kind, PLANT_STAGES[stage]);
}

/** 시듦 정도(`plantWilt`) → 문구. 큰 것부터. 문구는 부를 때마다 지금 문구로 만든다. */
const WILT_LABELS: readonly { wilt: number; label: () => string }[] = [
  { wilt: 1, label: () => m.portfolios_plant_wilt_heavy() },
  { wilt: 0.7, label: () => m.portfolios_plant_wilt_medium() },
  { wilt: 0.35, label: () => m.portfolios_plant_wilt_light() },
];

/** 비 세기가 이만큼이면 (마지막 달성 목표보다 20% 아래) "많이" 온다. */
const HEAVY_RAIN = 1;

/** 비 세기(`plantRain`) → 문구. 비가 오지 않으면 null. */
function rainLabel(rain: number): string | null {
  if (rain >= HEAVY_RAIN) return m.portfolios_plant_rain_heavy();
  if (rain > 0) return m.portfolios_plant_rain();
  return null;
}

/**
 * 식물 상태 문구 —시듦(비중 이탈 기간)과 비(시장 하락). 아무 일 없으면 null. 목표를 이뤘으면(금꽃) null —
 * 이룬 것은 시듦·비와 상관없이 그대로이고, 목표 막대가 이룬 것을 말한다. 화면마다 한 번만
 * 보인다 (막대는 비를 색으로만 나타낸다).
 */
export function plantConditionLabel(
  plant: Pick<PortfolioPlantView, "wilt" | "rain" | "ripe">
): string | null {
  if (plant.ripe) return null;
  const wilt = WILT_LABELS.find((step) => plant.wilt >= step.wilt)?.label() ?? null;
  const rain = rainLabel(plant.rain);
  if (wilt !== null && rain !== null) return m.portfolios_plant_condition_both({ wilt, rain });
  return wilt ?? rain;
}

/** 홈 목록의 진행 중 목표 한 줄 (포트폴리오마다 진행 중 목표는 하나다). */
export interface HomeGoalRow {
  portfolioId: string;
  /** 포트폴리오 이름 (없으면 "이름 없는 포트폴리오"). */
  name: string;
  stage: PortfolioPlantView["stage"];
  pot: PotColor;
  kind: PlantKind;
  /** 리밸런싱이 필요하다 — 식물 아이콘에 `!` 배지. */
  needsRebalance: boolean;
  /** 시듦 (비중 이탈 기간, `plantWilt`). */
  wilt: number;
  /** 비 (시장 하락, `plantRain`). */
  rain: number;
  /** 목표를 이뤘다 — 금꽃이 핀다 (수확할 수 있다). */
  ripe: boolean;
  /** 목표 상태 (`seasonGoalState`). */
  goalState: PortfolioPlantView["goalState"];
  /** 심은 뒤 늘어난 금액이 최종 목표까지의 몇 % 인지 (`seasonGoalPercent`). */
  goalPercent: number | null;
  /** 막대 위 단계 눈금 (%, `stageMarkPercents`). */
  stageMarks: number[];
  /** 목표 이름 (`goalTitle`). */
  title: string;
  /** 다음 단계·목표까지 남은 금액 한 줄 (`goalRemainingText`). 없으면 null. */
  remaining: string | null;
}

/** 진행 중 목표가 없는 포트폴리오 (홈에서 "목표 정하기" 로 권한다). */
export interface HomeNoGoalRow {
  portfolioId: string;
  name: string;
  pot: PotColor;
  kind: PlantKind;
  needsRebalance: boolean;
}

/**
 * 목표 이름 — 정한 방식("+10% 더 모으기"). 모르면(정한 방식을 적기 전의 목표) 최종 목표 금액("3,700만원 모으기"),
 * 그것도 없으면(이룬 목표) 식물 단계 이름.
 */
function goalTitle(plant: PortfolioPlantView, increase: GoalIncreaseValue | null): string {
  if (increase) return goalIncreaseLabel(increase);
  if (plant.finalGoalAmount !== null) {
    return m.home_garden_goal_title_amount({ amount: numberToKorean(plant.finalGoalAmount) });
  }
  return plantStageLabel(plant.kind, plant.stage);
}

/** 이룬 목표(수확 대기) 먼저, 그다음 진행률 높은 순 (같으면 포트폴리오 순서). */
function goalOrder(a: HomeGoalRow, b: HomeGoalRow): number {
  if (a.ripe !== b.ripe) return a.ripe ? -1 : 1;
  return (b.goalPercent ?? -1) - (a.goalPercent ?? -1);
}

/**
 * 홈 목록: 진행 중 목표(`goals`, 정렬은 `goalOrder`)와 진행 중 목표가 없는 포트폴리오(`withoutGoal`, 포트폴리오 순서).
 * 목표 이름은 정한 방식(`storedGoalIncrease`)으로 부르므로 포트폴리오의 진행 중 목표를 본다.
 */
export function homeGoalRows(
  plants: readonly PortfolioPlantView[],
  portfolios: readonly Pick<PortfolioItem, "id" | "goals">[]
): { goals: HomeGoalRow[]; withoutGoal: HomeNoGoalRow[] } {
  const goals: HomeGoalRow[] = [];
  const withoutGoal: HomeNoGoalRow[] = [];
  for (const plant of plants) {
    const base = {
      portfolioId: plant.portfolioId,
      name: plant.name || m.home_garden_unnamed_portfolio(),
      pot: potForPortfolio(plant.portfolioId),
      kind: plant.kind,
      needsRebalance: plant.rebalancing === "needs-rebalancing",
    };
    if (plant.empty) {
      withoutGoal.push(base);
      continue;
    }
    const portfolio = portfolios.find((p) => p.id === plant.portfolioId);
    const open = portfolio ? openGoalOf(portfolio) : null;
    const increase = open ? storedGoalIncrease(open) : null;
    goals.push({
      ...base,
      stage: plant.stage,
      wilt: plant.wilt,
      rain: plant.rain,
      ripe: plant.ripe,
      goalState: plant.goalState,
      goalPercent: plant.goalPercent,
      stageMarks: plant.stageMarks,
      title: goalTitle(plant, increase),
      remaining: goalRemainingText(plant, { short: true }),
    });
  }
  return { goals: goals.sort(goalOrder), withoutGoal };
}

// ── 포커스 상태 ────────────────────────────────────────────────────────────

/** 포커스한 포트폴리오 id. null 이면 정원 전체. 순서가 바뀌어도 같은 식물을 가리키게 id 로 둔다. */
export type GardenFocus = string | null;

export type GardenFocusAction =
  /** 식물 탭·목록 행 탭 (`null` = 정원 빈 곳 탭). */
  | { type: "pick"; portfolioId: string | null }
  /** 목록의 "정원 전체". */
  | { type: "overview" }
  /** 뒤로가기 (앱바·Android 시스템 뒤로가기). */
  | { type: "back" }
  /** 포트폴리오 목록이 바뀜 — 포커스한 포트폴리오가 없어졌으면 정원 전체로. */
  | { type: "sync"; portfolioIds: readonly string[] };

export function gardenFocusReducer(focus: GardenFocus, action: GardenFocusAction): GardenFocus {
  switch (action.type) {
    case "pick":
      return action.portfolioId;
    case "overview":
    case "back":
      return null;
    case "sync":
      return focus !== null && !action.portfolioIds.includes(focus) ? null : focus;
  }
}

/** 뒤로가기가 정원 안에서 끝나는지 (포커스를 풀 수 있으면 true, 정원 전체면 화면 뒤로가기로 넘긴다). */
export function gardenHandlesBack(focus: GardenFocus): boolean {
  return focus !== null;
}

/** 캔버스에 넘길 포커스 index. */
export function gardenFocusIndex(
  focus: GardenFocus,
  plants: readonly Pick<PortfolioPlantView, "portfolioId">[]
): number | null {
  if (focus === null) return null;
  const index = plants.findIndex((p) => p.portfolioId === focus);
  return index < 0 ? null : index;
}

// ── 성장 축하 ──────────────────────────────────────────────────────────────

export interface GrownPlant {
  portfolioId: string;
  name: string;
  kind: PlantKind;
  stage: PortfolioPlantView["stage"];
}

/**
 * 지난번 본 단계보다 자란 식물. 처음 볼 때(`previous` 가 null)와 새로 생긴 포트폴리오는 축하하지
 * 않는다 — 화면을 연 동안 자란 것만.
 */
export function grownSince(
  previous: ReadonlyMap<string, number> | null,
  plants: readonly Pick<PortfolioPlantView, "portfolioId" | "name" | "kind" | "stage">[]
): GrownPlant[] {
  if (previous === null) return [];
  return plants.flatMap((plant) => {
    const before = previous.get(plant.portfolioId);
    return before !== undefined && plant.stage > before
      ? [{ portfolioId: plant.portfolioId, name: plant.name, kind: plant.kind, stage: plant.stage }]
      : [];
  });
}
