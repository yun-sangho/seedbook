import { useMemo, useState } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useTotalValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import {
  monthlyTotalRows,
  type TotalValueRow,
} from "@mobile/features/investments/utils/total-value-rows";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { usePortfolioPlantViews } from "@mobile/features/portfolio/utils/use-portfolio-plants";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { formatReturnRate, formatSignedWon, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean, formatProfitWon } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/** `YYYY-MM` → "2026년 11월" (월별 줄·그달 총액 화면 제목). */
export function monthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  return m.accounts_monthly_month({ year: Number(year), month: Number(month) });
}

type Tab = "summary" | "records";

/**
 * 한눈에 보기 화면 (`/accounts/total`, 홈 바텀시트의 총액 줄): 맨 위에 모든 자산을 합친 지금 총액·수익 (만원으로 줄인 값을
 * 크게, 원 단위 금액을 그 옆에 작게), 그 아래 계좌 상세처럼 칩 탭 — "요약" (진행 중인 목표) 과
 * "기록" (월별 총액 — `total_value_record`, 하루 한 줄. 달을 누르면 그달 일별 총액 화면 `/accounts/total/:month`).
 */
export function TotalValueMobile() {
  useCopyVersion();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액 (홈·계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const totals = useMemo(() => summarizeAccounts(investments), [investments]);
  const [tab, setTab] = useState<Tab>("summary");

  return (
    <div className="pb-x4">
      <HoldingsPriceAsOfBanner investments={storedInvestments} />
      <section className="px-x4 pt-x4">
        <p className="flex flex-wrap items-baseline gap-x-x2">
          <span className="t9-bold tabular-nums">
            {numberToKorean(totals.current) || m.common_zero_won()}
          </span>
          <span className="t4-regular text-fg-neutral-subtle tabular-nums">
            {formatSignedWon(totals.current)}
          </span>
        </p>
        {storedInvestments.length > 0 && (
          <p className={`t4-medium mt-x1 tabular-nums ${profitToneClass(totals.profit)}`}>
            {formatProfitWon(totals.profit)} ({formatReturnRate(totals.returnRate)})
          </p>
        )}
      </section>
      <ChipTabsRoot
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        variant="neutralSolid"
        size="medium"
      >
        <div className="pt-x3">
          <ChipTabsList>
            <ChipTabsTrigger value="summary">{m.accounts_total_tab_summary()}</ChipTabsTrigger>
            <ChipTabsTrigger value="records">{m.accounts_total_tab_records()}</ChipTabsTrigger>
          </ChipTabsList>
        </div>
        <ChipTabsContent value="summary">
          <CurrentGoals />
        </ChipTabsContent>
        <ChipTabsContent value="records">
          <MonthlyTotals />
        </ChipTabsContent>
      </ChipTabsRoot>
    </div>
  );
}

/**
 * 요약 탭 — 지금 진행 중인 목표 (목표 금액을 정해 자라는 중이거나 열매가 열린 포트폴리오). 포트폴리오 목록과 같은 식물
 * 아바타, 이름과 목표 금액, 오른쪽에 진행률 (열매가 열렸으면 "수확할 수 있어요"). 누르면 그 포트폴리오.
 */
function CurrentGoals() {
  useCopyVersion();
  const { push } = useFlow();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const { plants } = usePortfolioPlantViews();
  const goals = useMemo(() => {
    const byId = new Map(portfolios.map((p) => [p.id, p]));
    return plants.flatMap((plant) => {
      const portfolio = byId.get(plant.portfolioId);
      const inProgress = plant.ripe || (!plant.empty && plant.finalGoalAmount !== null);
      return portfolio && inProgress ? [{ plant, portfolio }] : [];
    });
  }, [plants, portfolios]);

  if (goals.length === 0) return <EmptyLine>{m.accounts_overview_goals_empty()}</EmptyLine>;
  return (
    <List className="pt-x2">
      {goals.map(({ plant, portfolio }) => (
        <ListButtonItem
          key={plant.portfolioId}
          alignItems="center"
          onClick={() => push("PortfolioDetail", { id: plant.portfolioId })}
          prefix={
            <PortfolioPlantAvatar
              portfolio={portfolio}
              size={44}
              needsRebalance={plant.rebalancing === "needs-rebalancing"}
            />
          }
          title={<span className="t5-bold block truncate">{plant.name}</span>}
          detail={
            plant.finalGoalAmount !== null
              ? m.accounts_overview_goal_amount({ amount: numberToKorean(plant.finalGoalAmount) })
              : undefined
          }
          suffix={
            <span className="flex items-center gap-x2">
              <span className="t5-bold text-fg-neutral tabular-nums">
                {plant.ripe ? m.portfolios_goal_period_ripe() : `${plant.goalPercent ?? 0}%`}
              </span>
              {chevron}
            </span>
          }
        />
      ))}
    </List>
  );
}

/** 기록 탭 — 월별 총액 (최근 달부터). 달을 누르면 그달 일별 총액 화면. */
function MonthlyTotals() {
  const { push } = useFlow();
  const state = useTotalValueRecords({ view: "monthly" });
  const monthly = useMemo(
    () => monthlyTotalRows(state.status === "ready" ? state.records : []),
    [state]
  );
  if (state.status === "loading") return null;
  if (state.status === "error") return <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>;
  return (
    <TotalRows
      rows={monthly}
      label={monthLabel}
      onOpen={(month) => push("TotalValueMonth", { month })}
    />
  );
}

const chevron = <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />;

/**
 * 총액 기록 줄 — 그날(그달) 총액과 이전 줄 대비 변화 (만원, 계좌 "기록" 탭과 같은 모양). `onOpen` 이 있으면 줄을 누를 수
 * 있다 (월별 → 그달 화면).
 */
export function TotalRows({
  rows,
  label,
  onOpen,
}: {
  rows: TotalValueRow[];
  label: (key: string) => string;
  onOpen?: (key: string) => void;
}) {
  useCopyVersion();
  if (rows.length === 0) return <EmptyLine>{m.accounts_total_empty()}</EmptyLine>;
  return (
    <List className="pt-x2">
      {rows.map((row) => {
        const props = {
          title: label(row.key),
          suffix: (
            <span className="flex items-center gap-x2">
              <span className="block text-right">
                <span className="t4-medium text-fg-neutral block tabular-nums">
                  {numberToKorean(row.value) || m.common_zero_won()}
                </span>
                {row.change !== null && (
                  <span className={`t2-regular block tabular-nums ${profitToneClass(row.change)}`}>
                    {formatProfitKorean(row.change)}
                    {row.changeRate !== null && ` (${formatReturnRate(row.changeRate)})`}
                  </span>
                )}
              </span>
              {onOpen && chevron}
            </span>
          ),
        };
        return onOpen ? (
          <ListButtonItem key={row.key} {...props} onClick={() => onOpen(row.key)} />
        ) : (
          <ListItem key={row.key} {...props} />
        );
      })}
    </List>
  );
}
