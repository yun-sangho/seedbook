"use client";

import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import {
  describeDriftRuleShort,
  driftRuleExample,
} from "@mobile/features/portfolio/utils/drift-percent";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";

/**
 * 포트폴리오 상세 목표 탭의 벗어남 기준: 경고 기준(짧게) + 연결 계좌의 지금 상태. 벗어난 계좌가 있으면
 * 몇 개인지 한 줄 더 쓰고, `onRebalance` 가 있으면 리밸런싱으로 가는 버튼을 둔다 (식물 줄이 이미 같은 버튼을
 * 보여주면 호출측이 넘기지 않는다). 기준을 숫자로 푼 예시는 수정 시트가 보여준다. 연결 계좌가 없으면 상태는
 * 생략한다.
 */
export function PortfolioDriftRow({
  portfolio,
  summary,
  linkedCount,
  onEdit,
  onRebalance,
}: {
  portfolio: PortfolioItem;
  summary: PortfolioDriftSummary;
  linkedCount: number;
  onEdit: () => void;
  onRebalance?: () => void;
}) {
  const breached = linkedCount > 0 && summary.breachedCount > 0;
  return (
    <div className="py-x2">
      <div className="flex min-h-x8 items-center gap-x2">
        <p className="t4-medium min-w-0 flex-1 truncate tabular-nums">
          <span className="text-fg-neutral-subtle font-normal">기준 </span>
          {describeDriftRuleShort(portfolio)}
        </p>
        {linkedCount > 0 && <DriftStatusBadge summary={summary} />}
        <ActionButton variant="neutralWeak" size="xsmall" onClick={onEdit} aria-label="기준 수정">
          수정
        </ActionButton>
      </div>
      {breached && (
        <div className="flex min-h-x8 items-center gap-x2">
          <p className="t3-regular text-fg-neutral-subtle min-w-0 flex-1">
            계좌 {linkedCount}개 중 {summary.breachedCount}개가 기준을 벗어났어요
          </p>
          {onRebalance && (
            <ActionButton variant="neutralWeak" size="xsmall" onClick={onRebalance}>
              리밸런싱 보기
            </ActionButton>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 기준을 실제 숫자로 푼 예시 한 줄 ("목표 20% → 17%~23% 밖이면 기준 벗어남").
 * `highlight` 면 허용 범위를 강조색으로 보여준다 (시트). 좁은 화면에서도 두 줄로 넘치지 않게 말줄임한다.
 * 카드와 알림 기준 시트가 같이 쓴다.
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
  const { target, range } = driftRuleExample(rule, targetPercent);
  const rangeClass = highlight ? "text-fg-brand font-bold" : undefined;
  return (
    <p className={cn("truncate tabular-nums", className)}>
      <span>
        목표 {target} →{" "}
        {range === null ? (
          <span className={rangeClass}>조금만 달라도</span>
        ) : (
          <>
            <span className={rangeClass}>{range}</span> 밖이면
          </>
        )}{" "}
        기준 벗어남
      </span>
    </p>
  );
}

/** 연결 계좌의 벗어남 상태를 짧은 배지로. 판단할 수 있는 계좌가 없으면 표시하지 않는다. */
function DriftStatusBadge({ summary }: { summary: PortfolioDriftSummary }) {
  if (summary.breachedCount > 0) {
    return (
      <Badge tone="warning" variant="weak" className="shrink-0">
        기준 벗어남
      </Badge>
    );
  }
  if (summary.okCount > 0) {
    return (
      <Badge tone="positive" variant="weak" className="shrink-0">
        기준 안
      </Badge>
    );
  }
  return null;
}
