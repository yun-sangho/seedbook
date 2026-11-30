import { useCopyVersion } from "@mobile/lib/live-copy";
import { Callout } from "@mobile/seed-design/ui/callout";
import { m } from "@seedbook/domain/copy";
import type { UnpricedStock } from "../utils/start-block";

/**
 * 시세를 모르는 포트폴리오 종목 안내 — 왜 시작할 수 없는지와 다음 행동. 불러오는 중인 종목은
 * 잠깐이라 여기서 알리지 않는다 (시작 버튼이 알린다).
 * - `blocking`: 새 리밸런싱을 막는다. 아니면 (이미 진행 중) 시세를 모른다는 것만 알린다.
 */
export function UnpricedStocksNotice({
  stocks,
  blocking,
}: {
  stocks: readonly UnpricedStock[];
  blocking: boolean;
}) {
  useCopyVersion();
  const missing = stocks.filter((s) => s.reason === "missing");
  const failed = stocks.filter((s) => s.reason === "failed");
  if (missing.length === 0 && failed.length === 0) return null;

  return (
    <Callout
      tone={blocking ? "critical" : "warning"}
      title={blocking ? m.rebalancing_unpriced_blocking_title() : m.rebalancing_unpriced_title()}
      description={
        <span className="flex flex-col gap-x1">
          {failed.length > 0 && (
            <span>{m.rebalancing_unpriced_failed({ names: names(failed) })}</span>
          )}
          {missing.length > 0 && (
            <span>{m.rebalancing_unpriced_missing({ names: names(missing) })}</span>
          )}
          {blocking && missing.length > 0 && <span>{m.rebalancing_unpriced_missing_hint()}</span>}
        </span>
      }
    />
  );
}

function names(stocks: readonly UnpricedStock[]): string {
  return stocks.map((s) => s.name).join(", ");
}
