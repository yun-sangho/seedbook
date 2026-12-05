import { Fragment, useMemo, useState } from "react";
import {
  IconArrowClockwiseCircularFill,
  IconCheckmarkCircleFill,
  IconChevronRightLine,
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
import { ActionableCallout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatReturnRate, formatSignedWon, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/** 이름 아래 단계 + 상태 (시듦·비). 막대는 같은 상태를 다시 말하지 않는다. */
function stageLabel(row: GardenRow): string {
  const stage = plantStageLabel(row.kind, row.stage, row.empty);
  const condition = plantConditionLabel(row);
  return condition ? `${stage} · ${condition}` : stage;
}

/**
 * 바텀시트 머리: 총 평가금액·수익 (지금 시세로 다시 계산한 금액, 계좌 상세와 같은 값)과 그 아래 원 단위 금액. 총액 줄을
 * 누르면 총 평가금액 화면(`onOpen`) — 시트 높이는 손잡이·"총 평가금액" 글자 줄을 탭하거나 끌어서 바꾼다. 계좌가 없으면
 * 문구만.
 */
export function GardenTotalHeader({
  investments,
  onOpen,
}: {
  investments: InvestmentItem[];
  onOpen: () => void;
}) {
  useCopyVersion();
  const liveInvestments = useLiveAccounts(investments);
  const totals = useMemo(() => summarizeAccounts(liveInvestments), [liveInvestments]);
  return (
    <section className="pt-x1 pb-x1">
      <p className="t4-medium text-fg-neutral-muted px-x4">{m.home_garden_total_label()}</p>
      {investments.length > 0 ? (
        <List>
          <ListButtonItem
            // 시트 머리의 탭(높이 바꾸기)에서 빠진다 — 끌기는 그대로 (`GardenSheet`).
            data-sheet-action=""
            onClick={onOpen}
            aria-label={m.home_garden_total_open()}
            title={
              <span className="flex flex-wrap items-baseline gap-x-x2">
                <span className="t8-bold text-fg-neutral tabular-nums">
                  {numberToKorean(totals.current) || m.home_garden_zero_won()}
                </span>
                <span className={`t4-medium tabular-nums ${profitToneClass(totals.profit)}`}>
                  {formatProfitKorean(totals.profit)} ({formatReturnRate(totals.returnRate)})
                </span>
              </span>
            }
            detail={<span className="tabular-nums">{formatSignedWon(totals.current)}</span>}
            suffix={<Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />}
          />
        </List>
      ) : (
        <p className="t8-bold mt-x1 px-x4 pb-x2">{m.home_garden_zero_won()}</p>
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
  const copyVersion = useCopyVersion();
  const { push } = useFlow();
  // 바구니 = 끝난(수확한) 목표.
  const harvestCount = usePortfolioStore((s) =>
    s.portfolios.reduce((n, p) => n + p.goals.filter((g) => g.endedAt !== null).length, 0)
  );
  const [basketOpen, setBasketOpen] = useState(false);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액 (계좌 상세와 같은 값).
  const liveInvestments = useLiveAccounts(investments);
  // 행·배너에 카탈로그 문구(이름 없는 포트폴리오·계좌, 진행 문구)가 들어가 문구가 바뀌면 다시 만든다.
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion 은 받은 문구로 다시 만들기 위한 의존성
  const rows = useMemo(
    () => gardenRows(plants, portfolios, liveInvestments),
    [copyVersion, plants, portfolios, liveInvestments]
  );

  const sessions = useRebalancingStore((s) => s.sessions);
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion 은 받은 문구로 다시 만들기 위한 의존성
  const resumeBanner = useMemo(
    () => inProgressBanner(sessions, new Map(investments.map((inv) => [inv.id, inv.accountName]))),
    [copyVersion, sessions, investments]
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
          title={m.home_garden_first_title()}
          primaryActionProps={{ children: m.home_garden_first_action(), onClick: onPlantFirstSeed }}
        />
      ) : (
        <>
          <p className="t3-regular text-fg-neutral-subtle flex h-x10 items-center px-x4">
            {m.home_garden_portfolio_count({ count: rows.length })}
          </p>
          <List>
            {rows.map((row) => (
              <Fragment key={row.portfolioId}>
                <ListDivider inset />
                <ListButtonItem
                  onClick={() => onOpenPortfolio(row.portfolioId)}
                  aria-label={m.home_garden_row_label({ name: row.name })}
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
                  // 식물 이름이 붙으면 길어져 제목은 한 줄을 다 쓰고, 단계·상태는 그 아래 줄에.
                  title={<span className="t5-bold block min-w-0 truncate">{row.name}</span>}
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
                        ariaLabel={m.home_garden_row_goal_label({ name: row.name })}
                      />
                    </span>
                  }
                  suffix={
                    <span className="pl-x2 text-right">
                      {row.value === null ? (
                        <span className="t3-regular text-fg-neutral-subtle">
                          {m.home_garden_row_no_account()}
                        </span>
                      ) : (
                        <>
                          <span className="t5-bold text-fg-neutral block tabular-nums">
                            {numberToKorean(row.value) || m.home_garden_zero_won()}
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
              {m.home_garden_add_portfolio()}
            </ActionButton>
            {harvestCount > 0 && (
              <ActionButton variant="ghost" size="medium" onClick={() => setBasketOpen(true)}>
                {m.home_garden_basket_button({ count: harvestCount })}
              </ActionButton>
            )}
          </div>
          <BasketSheet open={basketOpen} onOpenChange={setBasketOpen} />
        </>
      )}
    </div>
  );
}
