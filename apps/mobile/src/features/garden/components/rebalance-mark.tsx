import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";
import { REBALANCE_BADGE_COLOR } from "../plant-3d/plant-options";

/** 목표 비중에서 벗어난 식물 표시 — 정원의 `!` 배지와 같은 모양 (작은 원형 !). */
export function RebalanceMark({ size = 18 }: { size?: number }) {
  useCopyVersion();
  return (
    <span
      role="img"
      aria-label={m.portfolios_plant_rebalance_mark()}
      // seed-ignore: SEED 에 테두리 두께 토큰이 없다 — 정원 3D `!` 배지와 같은 1.5px 흰 테두리
      className="inline-flex shrink-0 items-center justify-center rounded-full border-[1.5px] border-palette-static-white font-bold leading-none text-palette-static-white"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.62),
        backgroundColor: REBALANCE_BADGE_COLOR,
      }}
    >
      !
    </span>
  );
}
