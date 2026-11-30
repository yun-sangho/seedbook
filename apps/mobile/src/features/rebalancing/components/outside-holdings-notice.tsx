import { useCopyVersion } from "@mobile/lib/live-copy";
import { Callout } from "@mobile/seed-design/ui/callout";
import { formatWithCommas } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import type { OutsideHolding } from "../utils/holdings-outside-portfolio";

/**
 * 계좌에 있지만 포트폴리오 목표에 없는 종목 안내.
 * - `blocking`: 리밸런싱을 시작할 수 없다고 알린다 (시작 화면).
 * - 아니면: 계산에서 제외하고 있다고 알린다 (이미 진행 중인 리밸런싱).
 */
export function OutsideHoldingsNotice({
  holdings,
  blocking,
}: {
  holdings: OutsideHolding[];
  blocking: boolean;
}) {
  useCopyVersion();
  if (holdings.length === 0) return null;

  const list = holdings
    .map((h) =>
      m.rebalancing_outside_holdings_item({
        name: h.name,
        quantity: formatWithCommas(h.quantity),
      })
    )
    .join(", ");
  return (
    <Callout
      tone={blocking ? "critical" : "warning"}
      title={
        blocking
          ? m.rebalancing_outside_holdings_blocking_title()
          : m.rebalancing_outside_holdings_title()
      }
      description={
        blocking
          ? m.rebalancing_outside_holdings_blocking_description({ list })
          : m.rebalancing_outside_holdings_description({ list })
      }
    />
  );
}
