import { IconExclamationmarkTriangleFill } from "@karrotmarket/react-monochrome-icon";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/**
 * 비중 기준을 벗어난 표시 — SEED 경고 삼각형(`fg.warning`) 하나 (뒤에 원을 깔지 않는다).
 * 정원 3D 배지(`plant-3d/rebalance-badge.ts`)와 같은 모양.
 */
export function RebalanceMark({ size = 18 }: { size?: number }) {
  useCopyVersion();
  return (
    <span
      role="img"
      aria-label={m.portfolios_plant_rebalance_mark()}
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Icon svg={<IconExclamationmarkTriangleFill />} size={`${size}px`} color="fg.warning" />
    </span>
  );
}
