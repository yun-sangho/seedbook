"use client";

import { useId } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describeDriftRuleShort } from "@mobile/features/portfolio/utils/drift-percent";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Icon } from "@seed-design/react";
import { DriftRuleExample } from "./portfolio-drift-card";

/**
 * 포트폴리오 상세에서 가장 중요한 정보 — 이 포트폴리오의 기준. 탭 위에 두어 어느 탭에서도 보인다
 * (List Header 묶음). 기준(크게)과 그 기준을 숫자로 푼 예시, 연결 계좌의 기준 안/기준 벗어남을 한 행에 두고
 * 누르면 기준을 고친다. 벗어난 계좌가 있으면 몇 개인지 알리고, "리밸런싱 하러 가기" 를 누르면 리밸런싱으로 간다. 연결 계좌가
 * 없으면 상태는 생략한다.
 */
export function PortfolioRuleSection({
  portfolio,
  exampleTarget,
  summary,
  linkedCount,
  onEdit,
  onRebalance,
}: {
  portfolio: Pick<PortfolioItem, "driftMode" | "driftThresholdPercent">;
  /** 예시에 쓸 목표 비중 (%, `exampleTargetPercent`). */
  exampleTarget: number;
  summary: PortfolioDriftSummary;
  linkedCount: number;
  onEdit: () => void;
  onRebalance: () => void;
}) {
  const titleId = useId();
  const breached = linkedCount > 0 && summary.breachedCount > 0;
  return (
    <section aria-labelledby={titleId}>
      <ListHeader id={titleId} variant="boldSolid">
        이 포트폴리오의 기준
      </ListHeader>
      <List>
        <ListButtonItem
          title={<span className="t6-bold tabular-nums">{describeDriftRuleShort(portfolio)}</span>}
          detail={
            <DriftRuleExample
              rule={portfolio}
              targetPercent={exampleTarget}
              className="t4-regular text-fg-neutral-subtle"
            />
          }
          suffix={
            <span className="flex items-center gap-x2">
              {linkedCount > 0 && <DriftStatusBadge summary={summary} />}
              <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />
            </span>
          }
          onClick={onEdit}
        />
      </List>
      {breached && (
        <div className="px-x4 pb-x1">
          {/* 누르면 화면이 바뀌므로 어디로 가는지 링크 글자로 알린다 (Callout 의 Link Text). */}
          <Callout
            tone="warning"
            description={`계좌 ${linkedCount}개 중 ${summary.breachedCount}개가 기준을 벗어났어요.`}
            linkProps={{ children: "리밸런싱 하러 가기", onClick: onRebalance }}
          />
        </div>
      )}
    </section>
  );
}

/** 연결 계좌의 벗어남 상태를 배지로. 판단할 수 있는 계좌가 없으면 표시하지 않는다. */
function DriftStatusBadge({ summary }: { summary: PortfolioDriftSummary }) {
  if (summary.breachedCount > 0) {
    return (
      <Badge tone="warning" variant="solid" size="large">
        기준 벗어남
      </Badge>
    );
  }
  if (summary.okCount > 0) {
    return (
      <Badge tone="positive" variant="weak" size="large">
        기준 안
      </Badge>
    );
  }
  return null;
}
