"use client";

import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { driftRuleExample } from "@mobile/features/portfolio/utils/drift-percent";
import { markCopyValue, splitMarkedCopy } from "@mobile/lib/copy-marks";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { m } from "@seedbook/domain/copy";

/**
 * 기준을 실제 숫자로 푼 예시 한 줄 ("비중 20% → 17%~23% 밖이면 기준 벗어남").
 * `highlight` 면 허용 범위를 강조색으로 보여준다 (시트). 좁은 화면에서도 두 줄로 넘치지 않게 말줄임한다.
 * 알림 기준 시트가 쓴다.
 */
export function DriftRuleExample({
  rule,
  targetPercent,
  highlight = false,
  className,
}: {
  rule: Pick<PortfolioItem, "driftMode" | "driftThresholdPercent">;
  targetPercent: number;
  highlight?: boolean;
  className?: string;
}) {
  useCopyVersion();
  const { target, range } = driftRuleExample(rule, targetPercent);
  const rangeClass = highlight ? "text-fg-brand font-bold" : undefined;
  // 허용 범위(없으면 "조금만 달라도")를 강조한다.
  const text =
    range === null
      ? m.portfolios_detail_rule_example_any({
          target,
          condition: markCopyValue(m.portfolios_detail_rule_example_any_condition()),
        })
      : m.portfolios_detail_rule_example_range({ target, range: markCopyValue(range) });
  return (
    <p className={cn("truncate tabular-nums", className)}>
      <span>
        {splitMarkedCopy(text).map((part, i) =>
          part.marked ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: 한 문장을 나눈 조각 — 순서가 바뀌지 않는다
            <span key={i} className={rangeClass}>
              {part.text}
            </span>
          ) : (
            part.text
          )
        )}
      </span>
    </p>
  );
}
