"use client";

import { useMemo } from "react";
import { gardenLayout } from "../plant-3d/garden-layout";
import type { PlantOptions } from "../plant-3d/plant-options";
import type { PlantSlot } from "../plant-3d/plant-renderer";
import { GardenCanvas } from "./garden-canvas";

/** 식물 하나를 그릴 때의 배치 폭 (`gardenLayout(1).width`). */
const SINGLE_PLANT_WIDTH = gardenLayout(1).width;

/** 식물 하나를 3D 로 크게 (정원과 같은 그림, 돌려 보기만). 가로 꽉 찬 16:9 상자. */
export function Plant3DView({ id, options }: { id: string; options: PlantOptions }) {
  const slots = useMemo<PlantSlot[]>(() => [{ id, options, x: 0, z: 0 }], [id, options]);
  return (
    <div className="garden-sky rounded-r3 relative aspect-video overflow-hidden">
      <GardenCanvas
        slots={slots}
        layoutWidth={SINGLE_PLANT_WIDTH}
        garden={false}
        className="absolute inset-0"
      />
    </div>
  );
}
