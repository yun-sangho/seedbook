import type { RecordValues } from "../define-record";
import type { goal, PLANT_KINDS } from "../records/goal";
import type { wish } from "../records/wish";

/** 식물의 성장 단계 (= 목표에서 이룬 단계 수, 열매 전까지): 씨앗 0 → 새싹 1 → 묘목 2 → 나무 3 → 꽃 4. */
export type PlantStage = 0 | 1 | 2 | 3 | 4;

/** 식물 종류 (`PLANT_KINDS`). */
export type PlantKind = (typeof PLANT_KINDS)[number];

/** 목표 레코드 값 (`goal`). */
export type GoalValues = RecordValues<typeof goal>;

/** 목표의 단계 하나 — 단계 금액과 이룬 시각 (아직이면 null). */
export type GoalStage = GoalValues["stages"][number];

/** 소원 레코드 값 (`wish`). */
export type WishValues = RecordValues<typeof wish>;

/** 꽃 — 단계 목표로 자랄 수 있는 마지막 단계. 다섯 번째 단계를 이루면 열매가 열린다. */
export const MAX_PLANT_STAGE: PlantStage = 4;
