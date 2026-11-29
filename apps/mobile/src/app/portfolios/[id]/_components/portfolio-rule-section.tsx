"use client";

import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describeDriftRuleShort } from "@mobile/features/portfolio/utils/drift-percent";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/**
 * 포트폴리오 상세에서 가장 중요한 정보 — 이 포트폴리오의 리밸런싱 기준. 탭 위에 두어 어느 탭에서도 보인다.
 * 한 줄 "리밸런싱 기준 · 비중 ±5%p ›" (누르면 기준을 고친다 — 숫자 예시는 수정 시트에). 상태는 줄 아래 상자 하나로:
 * 연결 계좌가 모두 기준 안이면 "모든 계좌가 기준에 맞아요.", 벗어난 계좌가 있으면 줄 아래 경고 상자("기준을 벗어난 계좌가
 * 있어요." + "리밸런싱 하러 가기"). 연결 계좌가 없으면 상태는 생략한다.
 */
export function PortfolioRuleSection({
  portfolio,
  summary,
  linkedCount,
  onEdit,
  onRebalance,
}: {
  portfolio: Pick<PortfolioItem, "driftMode" | "driftThresholdPercent">;
  summary: PortfolioDriftSummary;
  linkedCount: number;
  onEdit: () => void;
  onRebalance: () => void;
}) {
  useCopyVersion();
  const breached = linkedCount > 0 && summary.breachedCount > 0;
  // 판단할 수 없는 계좌(보유·시세 없음)가 있으면 "모든 계좌" 라고 하지 않는다.
  const allWithin =
    linkedCount > 0 && summary.breachedCount === 0 && summary.okCount === linkedCount;
  return (
    <section>
      <List>
        <ListButtonItem
          title={<span className="t5-bold">{m.portfolios_detail_rule_title()}</span>}
          suffix={
            <span className="flex items-center gap-x2">
              <span className="t5-bold tabular-nums">{describeDriftRuleShort(portfolio)}</span>
              <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />
            </span>
          }
          onClick={onEdit}
        />
      </List>
      {allWithin && (
        <div className="px-x4 pb-x1">
          <Callout tone="positive" description={m.portfolios_detail_rule_all_within()} />
        </div>
      )}
      {breached && (
        <div className="px-x4 pb-x1">
          {/* 누르면 화면이 바뀌므로 어디로 가는지 링크 글자로 알린다 (Callout 의 Link Text). */}
          <Callout
            tone="warning"
            description={m.portfolios_detail_rule_some_outside()}
            linkProps={{ children: m.portfolios_detail_rule_go_rebalance(), onClick: onRebalance }}
          />
        </div>
      )}
    </section>
  );
}
