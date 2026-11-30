"use client";

import { Fragment, useMemo, useState } from "react";
import {
  IconArrowClockwiseCircularFill,
  IconCheckmarkCircleFill,
  IconPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import { switchTab } from "@mobile/app/_stack/stack-control";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { BasketSheet } from "@mobile/features/garden/components/basket-sheet";
import { GoalBar } from "@mobile/features/garden/components/goal-bar";
import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import { RebalanceMark } from "@mobile/features/garden/components/rebalance-mark";
import { PLANT_STAGES } from "@mobile/features/garden/plant-3d/plant-options";
import {
  type GardenRow,
  gardenRows,
  plantConditionLabel,
  plantStageLabel,
} from "@mobile/features/garden/utils/garden-home";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { useRebalancingHomeTab } from "@mobile/features/rebalancing/stores/rebalancing-home-tab-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { inProgressBanner } from "@mobile/features/rebalancing/utils/in-progress-banner";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { ActionableCallout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/**
 * 이름 옆 배지 — 홈은 포트폴리오를 보는 곳이라 비중 기준 상태를 먼저 말한다. 연결 계좌가 없으면 그것부터
 * (판정할 계좌가 없다), 판정할 수 없으면(목표 비중·시세 없음) 배지 없이.
 */
function RuleBadge({ row }: { row: GardenRow }) {
  if (row.value === null) {
    return (
      <Badge tone="warning" variant="weak">
        연결 계좌 없음
      </Badge>
    );
  }
  if (row.rebalancing === "needs-rebalancing") {
    return (
      <Badge tone="warning" variant="weak">
        {m.home_garden_row_rule_outside()}
      </Badge>
    );
  }
  if (row.rebalancing === "ok") {
    return (
      <Badge tone="neutral" variant="weak">
        {m.home_garden_row_rule_within()}
      </Badge>
    );
  }
  return null;
}

/** 이름 아래 단계 + 상태 (시듦·비). 막대는 같은 상태를 다시 말하지 않는다. */
function stageLabel(row: GardenRow): string {
  const stage = plantStageLabel(row.kind, row.stage, row.empty);
  const condition = plantConditionLabel(row);
  return condition ? `${stage} · ${condition}` : stage;
}

/**
 * 바텀시트 머리: 총 평가금액·수익 (지금 시세로 다시 계산한 금액, 계좌 상세와 같은 값). 계좌가 없으면
 * 문구만.
 */
export function GardenTotalHeader({ investments }: { investments: InvestmentItem[] }) {
  const liveInvestments = useLiveAccounts(investments);
  const totals = useMemo(() => summarizeAccounts(liveInvestments), [liveInvestments]);
  return (
    <section className="px-x5 pt-x1 pb-x3">
      <p className="t4-medium text-fg-neutral-muted">총 평가금액</p>
      {investments.length > 0 ? (
        <div className="mt-x1 flex flex-wrap items-baseline gap-x-x2">
          <p className="t8-bold tabular-nums">{numberToKorean(totals.current) || "0원"}</p>
          <p className={`t4-medium tabular-nums ${profitToneClass(totals.profit)}`}>
            {formatProfitKorean(totals.profit)} ({formatReturnRate(totals.returnRate)})
          </p>
        </div>
      ) : (
        <p className="t8-bold mt-x1">0원</p>
      )}
    </section>
  );
}

/**
 * 정원 전체일 때의 목록: 총 평가금액·리밸런싱 이어하기, 그리고 포트폴리오 식물마다 한 행.
 * 행을 누르면 포트폴리오 상세로 간다. 포트폴리오가 없으면 포트폴리오 만들기.
 */
export function GardenOverviewList({
  plants,
  portfolios,
  investments,
  onOpenPortfolio,
  onPlantFirstSeed,
}: {
  plants: PortfolioPlantView[];
  portfolios: PortfolioItem[];
  investments: InvestmentItem[];
  onOpenPortfolio: (portfolioId: string) => void;
  onPlantFirstSeed: () => void;
}) {
  useCopyVersion();
  const { push } = useFlow();
  // 바구니 = 끝난(수확한) 목표.
  const harvestCount = usePortfolioStore((s) =>
    s.portfolios.reduce((n, p) => n + p.goals.filter((g) => g.endedAt !== null).length, 0)
  );
  const [basketOpen, setBasketOpen] = useState(false);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액 (계좌 상세와 같은 값).
  const liveInvestments = useLiveAccounts(investments);
  const rows = useMemo(
    () => gardenRows(plants, portfolios, liveInvestments),
    [plants, portfolios, liveInvestments]
  );

  const sessions = useRebalancingStore((s) => s.sessions);
  const resumeBanner = useMemo(
    () => inProgressBanner(sessions, new Map(investments.map((inv) => [inv.id, inv.accountName]))),
    [sessions, investments]
  );
  const showInProgressList = useRebalancingHomeTab((s) => s.setTab);
  const resume = () => {
    if (resumeBanner?.sessionId) {
      push("RebalancingSession", { id: resumeBanner.sessionId });
      return;
    }
    showInProgressList("in-progress");
    switchTab("rebalancing");
  };

  return (
    <div className="pb-x4">
      {resumeBanner && (
        <div className="px-x4 pb-x3">
          <ActionableCallout
            tone={resumeBanner.readyToComplete ? "positive" : "informative"}
            prefixIcon={
              resumeBanner.readyToComplete ? (
                <IconCheckmarkCircleFill />
              ) : (
                <IconArrowClockwiseCircularFill />
              )
            }
            title={resumeBanner.title}
            description={resumeBanner.description}
            onClick={resume}
          />
        </div>
      )}

      {rows.length === 0 ? (
        <ResultSection
          title="첫 포트폴리오를 만들어 보세요"
          description="포트폴리오를 만들면 정원에 빈 화분이 놓여요. 목표를 더하면 씨앗이 심기고 자라기 시작해요."
          primaryActionProps={{ children: "포트폴리오 만들기", onClick: onPlantFirstSeed }}
        />
      ) : (
        <>
          <p className="t3-regular text-fg-neutral-subtle flex h-x10 items-center px-x4">
            {rows.length}개 포트폴리오
          </p>
          <List>
            {rows.map((row) => (
              <Fragment key={row.portfolioId}>
                <ListDivider inset />
                <ListButtonItem
                  onClick={() => onOpenPortfolio(row.portfolioId)}
                  aria-label={`${row.name} 포트폴리오 보기`}
                  className="min-w-0"
                  // 제목·단계·막대가 행 너비를 다 쓰게 (SEED 레시피는 왼쪽 정렬로 글자 너비만큼). 레시피 CSS 가
                  // Tailwind 유틸리티보다 앞서 inline style 로 둔다.
                  style={{ alignItems: "stretch" }}
                  prefix={
                    <span className="relative">
                      <PlantAvatar
                        stage={PLANT_STAGES[row.stage]}
                        pot={row.pot}
                        kind={row.kind}
                        ripe={row.ripe}
                        empty={row.empty}
                        rain={row.rain}
                        size={44}
                      />
                      {row.needsRebalance && (
                        <span className="absolute -top-[var(--seed-dimension-x0_5)] -right-[var(--seed-dimension-x0_5)]">
                          <RebalanceMark size={16} />
                        </span>
                      )}
                    </span>
                  }
                  // 제목 줄은 이름 + 기준 배지, 단계·상태는 그 아래 줄에. 이름이 길면 이름만 줄인다.
                  title={
                    <span className="flex min-w-0 items-center gap-x1_5">
                      <span className="t5-bold min-w-0 truncate">{row.name}</span>
                      <span className="shrink-0">
                        <RuleBadge row={row} />
                      </span>
                    </span>
                  }
                  detail={
                    <span className="block w-full min-w-0">
                      <span
                        className={`t3-regular block truncate ${row.wilt > 0 && !row.ripe ? "text-fg-warning" : "text-fg-neutral-subtle"}`}
                      >
                        {stageLabel(row)}
                      </span>
                      <GoalBar
                        className="mt-x1_5"
                        stage={row.stage}
                        goalState={row.goalState}
                        goalPercent={row.goalPercent}
                        wilt={row.wilt}
                        rain={row.rain}
                        ariaLabel={`${row.name} 목표 도달`}
                      />
                    </span>
                  }
                  suffix={
                    <span className="pl-x2 text-right">
                      {row.value !== null && (
                        <>
                          <span className="t5-bold text-fg-neutral block tabular-nums">
                            {numberToKorean(row.value) || "0원"}
                          </span>
                          {row.returnRate !== null && (
                            <span
                              className={`t3-medium mt-x0_5 block tabular-nums ${profitToneClass(row.returnRate)}`}
                            >
                              {formatReturnRate(row.returnRate)}
                            </span>
                          )}
                        </>
                      )}
                    </span>
                  }
                />
              </Fragment>
            ))}
          </List>
          <Divider />
          <div className="flex flex-wrap justify-center gap-x2 pt-x4">
            <ActionButton variant="ghost" size="medium" onClick={onPlantFirstSeed}>
              <Icon svg={<IconPlusLine />} />
              포트폴리오 추가
            </ActionButton>
            {harvestCount > 0 && (
              <ActionButton variant="ghost" size="medium" onClick={() => setBasketOpen(true)}>
                🧺 바구니 {harvestCount}
              </ActionButton>
            )}
          </div>
          <BasketSheet open={basketOpen} onOpenChange={setBasketOpen} />
        </>
      )}
    </div>
  );
}
