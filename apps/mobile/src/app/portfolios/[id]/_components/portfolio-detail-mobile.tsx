"use client";

import { useMemo, useState } from "react";
import { usePopThenRemove } from "@mobile/app/_stack/use-pop-then-remove";
import { HeaderAction } from "@mobile/components/mobile/header-action";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { useNotificationSettingsStore } from "@mobile/features/notifications/stores/notification-settings-store";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { exampleTargetPercent } from "@mobile/features/portfolio/utils/drift-percent";
import { progressOf } from "@mobile/features/portfolio/utils/goal-progress";
import { linkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { portfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { resolvePortfolioAccounts } from "@mobile/features/portfolio/utils/resolve-portfolio-accounts";
import { summarizePortfolioDrift } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { useGoalSeasons } from "@mobile/features/portfolio/utils/use-goal-seasons";
import { useHourlyNow } from "@mobile/features/portfolio/utils/use-portfolio-plants";
import { validateAllocations } from "@mobile/features/portfolio/utils/validate-allocations";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { rebalancingTarget } from "@mobile/features/rebalancing/utils/rebalancing-target";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatReturnRate, formatWithCommas, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { AddAllocationFlow, EditAllocationSheet } from "./allocation-sheets";
import { ImportAllocationsSheet } from "./import-allocations-sheet";
import { PortfolioAccountsTab } from "./portfolio-accounts-tab";
import { EditDriftThresholdSheet, PortfolioSettingsSheet } from "./portfolio-edit-sheets";
import { PortfolioGoalsTab } from "./portfolio-goals-tab";
import {
  EditPlantGoalSheet,
  EditPlantWishSheet,
  type PlantRowAction,
  PlantSeasonSheet,
  plantSeasonSheetText,
} from "./portfolio-plant-card";
import { PortfolioProgressTab } from "./portfolio-progress-tab";
import { PortfolioRuleSection } from "./portfolio-rule-section";
import { PortfolioStocksTab } from "./portfolio-stocks-tab";

type Tab = "progress" | "stocks" | "accounts" | "goals";

/** 탭 내용의 위 간격 — 모든 탭이 같은 높이에서 시작한다 (탭 안쪽에는 따로 두지 않는다). */
const TAB_PANEL_CLASS = "pt-x2";

type Editing =
  | { kind: "settings" }
  | { kind: "drift" }
  | { kind: "plant-goal" }
  /** 씨앗 심기 (종류·목표·소원). `harvestedWish` 가 있으면 방금 수확한 뒤 다시 심기. */
  | { kind: "plant-season"; harvestedWish?: string }
  /** 소원 고치기·이력. */
  | { kind: "plant-wish" }
  | { kind: "add-allocation" }
  | { kind: "import-allocations" }
  | { kind: "allocation"; id: string };

/** 모바일 포트폴리오 상세 (`/portfolios/[id]`). 계좌 상세와 같은 레이아웃. */
export function PortfolioDetailMobile({ id }: { id: string }) {
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  const { pop } = useFlow();

  if (!portfolio) {
    return (
      <div className="flex min-h-[60dvh] flex-col">
        <ResultSection
          title="포트폴리오를 찾을 수 없어요"
          description="삭제되었거나 잘못된 링크일 수 있습니다."
          primaryActionProps={{
            children: "돌아가기",
            onClick: () => pop(),
          }}
        />
      </div>
    );
  }

  return <PortfolioDetailBody portfolio={portfolio} />;
}

function PortfolioDetailBody({ portfolio }: { portfolio: PortfolioItem }) {
  useCopyVersion();
  const [tab, setTab] = useState<Tab>("progress");
  const [editing, setEditing] = useState<Editing | null>(null);
  const mutedPortfolioIds = useNotificationSettingsStore((s) => s.mutedPortfolioIds);
  const updateNotifications = useNotificationSettingsStore((s) => s.update);
  const setPortfolioNotify = (portfolioId: string, notify: boolean) => {
    const others = mutedPortfolioIds.filter((id) => id !== portfolioId);
    updateNotifications({ mutedPortfolioIds: notify ? others : [...others, portfolioId] });
  };

  const updatePortfolio = usePortfolioStore((s) => s.updatePortfolio);
  const removePortfolio = usePortfolioStore((s) => s.removePortfolio);
  const deletePortfolio = usePopThenRemove(() => removePortfolio(portfolio.id));
  const addAllocation = usePortfolioStore((s) => s.addAllocation);
  const updateAllocation = usePortfolioStore((s) => s.updateAllocation);
  const removeAllocation = usePortfolioStore((s) => s.removeAllocation);
  const setDriftThreshold = usePortfolioStore((s) => s.setDriftThreshold);
  const setDriftMode = usePortfolioStore((s) => s.setDriftMode);
  const setPlantGoal = usePortfolioStore((s) => s.setPlantGoal);
  const plantSeed = usePortfolioStore((s) => s.plantSeed);
  const harvestPlant = usePortfolioStore((s) => s.harvestPlant);
  const setPlantWish = usePortfolioStore((s) => s.setPlantWish);

  const investments = useInvestmentStore((s) => s.investments);
  const validation = useMemo(
    () => validateAllocations(portfolio.allocations),
    [portfolio.allocations]
  );
  const usedKeys = useMemo(
    () =>
      new Set(
        portfolio.allocations
          .filter((a) => a.market && a.ticker)
          .map((a) => `${a.market}:${a.ticker}`)
      ),
    [portfolio.allocations]
  );
  // 삭제된 계좌는 연결 목록에 남아 있어도 빠진다.
  const storedLinkedAccounts = useMemo(
    () => resolvePortfolioAccounts(portfolio, investments),
    [portfolio, investments]
  );
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액을 보여준다 (계좌 상세와 같은 값).
  const linkedAccounts = useLiveAccounts(storedLinkedAccounts);
  const linkedCount = linkedAccounts.length;
  const linkedTotals = useMemo(() => summarizeAccounts(linkedAccounts), [linkedAccounts]);
  // 계좌별 기준 안/기준 벗어남 — 목표 탭의 기준 줄과 계좌 탭의 목록이 같은 판정을 쓴다.
  const linkedHoldings = useMemo(
    () => linkedAccounts.flatMap((inv) => inv.holdings ?? []),
    [linkedAccounts]
  );
  const { prices } = useStockPrices(linkedHoldings);
  const accountStatuses = useMemo(
    () =>
      new Map(
        linkedAccounts.map((inv) => [
          inv.id,
          linkedPortfolioStatus(inv.id, [portfolio], linkedAccounts, prices),
        ])
      ),
    [portfolio, linkedAccounts, prices]
  );
  const driftSummary = useMemo(
    () => summarizePortfolioDrift(linkedAccounts.map((inv) => accountStatuses.get(inv.id) ?? null)),
    [linkedAccounts, accountStatuses]
  );
  // 목표 달성으로 자라는 것·이탈 시작일은 앱 전체의 `PortfolioPlantGrowthRunner` 가 저장한다.
  const now = useHourlyNow();
  const plant = useMemo(
    () => portfolioPlantView(portfolio, linkedAccounts, prices, now),
    [portfolio, linkedAccounts, prices, now]
  );
  // 목표 탭: 목표 하나 = 수확 주기 하나 (지금 목표 + 지난 수확).
  const goals = useGoalSeasons(portfolio);
  const { push } = useFlow();
  // "리밸런싱 하러 가기": 기준을 벗어난 계좌가 하나면 그 계좌의 리밸런싱으로 바로, 여러 개면 계좌 고르기.
  const sessions = useRebalancingStore((s) => s.sessions);
  const goRebalance = () => {
    const outside = linkedAccounts
      .filter((inv) => accountStatuses.get(inv.id)?.state === "needs-rebalancing")
      .map((inv) => inv.id);
    const target = rebalancingTarget(outside, sessions);
    if (target.screen === "RebalancingNew") push("RebalancingNew", {});
    else push(target.screen, { id: target.id });
  };
  // 지금 식물의 진행 (진행 중 목표, 없으면 빈 화분) — 시트들이 목표 하한·소원 이력을 본다.
  const progress = useMemo(() => progressOf(portfolio), [portfolio]);
  const onPlantAction = (action: PlantRowAction) => {
    switch (action) {
      case "goal":
        setEditing({ kind: "plant-goal" });
        return;
      case "season":
        setEditing({ kind: "plant-season" });
        return;
      case "wish":
        setEditing({ kind: "plant-wish" });
        return;
      case "rebalance":
        goRebalance();
        return;
      case "harvest": {
        const wish = progress.wish;
        if (harvestPlant(portfolio.id)) setEditing({ kind: "plant-season", harvestedWish: wish });
        return;
      }
    }
  };

  const totalPct = validation.totalPercent;
  const editingAllocation =
    editing?.kind === "allocation"
      ? portfolio.allocations.find((a) => a.id === editing.id)
      : undefined;

  const close = () => setEditing(null);
  const sheetProps = (open: boolean) => ({
    open,
    onOpenChange: (next: boolean) => !next && close(),
  });

  return (
    <div className="pb-x4">
      {/* 평가금액은 연결 계좌 보유 종목의 시세 기준 — 그 기준 시각을 알린다. */}
      <HoldingsPriceAsOfBanner investments={linkedAccounts} />
      <section className="px-x4 pt-x4 pb-x3">
        <div className="flex items-center gap-x4">
          <PortfolioPlantAvatar
            portfolio={portfolio}
            size={64}
            needsRebalance={plant.rebalancing === "needs-rebalancing"}
            rain={plant.rain}
          />
          <div className="min-w-0 flex-1">
            {/* 계좌 상세와 같은 모양 (1원 단위 + 만원 단위 보조) — 이 포트폴리오에 연결된 계좌만 합친다. */}
            <p className="flex flex-wrap items-baseline gap-x-x2">
              <span className="t8-bold tabular-nums">
                {formatWithCommas(Math.round(linkedTotals.current))}원
              </span>
              <span className="t3-regular text-fg-neutral-subtle tabular-nums">
                {numberToKorean(linkedTotals.current) || "0원"}
              </span>
            </p>
            {linkedCount > 0 ? (
              <>
                <p className={`t4-medium tabular-nums ${profitToneClass(linkedTotals.profit)}`}>
                  {formatProfitWon(linkedTotals.profit)} (
                  {formatReturnRate(linkedTotals.returnRate)})
                </p>
                <p className="t3-regular text-fg-neutral-subtle mt-x0_5">
                  투자원금 {formatWithCommas(linkedTotals.initial)}원 · 계좌 {linkedCount}개
                </p>
              </>
            ) : (
              <p className="t3-regular text-fg-neutral-subtle mt-x1">
                {m.portfolios_detail_no_linked_account_hint()}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 가장 중요한 정보 — 탭 위에 두어 어느 탭에서도 보인다. */}
      <PortfolioRuleSection
        portfolio={portfolio}
        summary={driftSummary}
        linkedCount={linkedCount}
        onEdit={() => setEditing({ kind: "drift" })}
        onRebalance={goRebalance}
      />

      <ChipTabsRoot
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        variant="neutralSolid"
        size="medium"
      >
        <div className="pt-x3">
          <ChipTabsList>
            <ChipTabsTrigger value="progress">{m.portfolios_detail_tab_progress()}</ChipTabsTrigger>
            <ChipTabsTrigger value="stocks">
              {m.portfolios_detail_tab_stocks({ count: portfolio.allocations.length })}
            </ChipTabsTrigger>
            <ChipTabsTrigger value="accounts">
              {m.portfolios_detail_tab_accounts({ count: linkedCount })}
            </ChipTabsTrigger>
            <ChipTabsTrigger value="goals">
              {m.portfolios_detail_tab_goals({ count: goals.length })}
            </ChipTabsTrigger>
          </ChipTabsList>
        </div>

        <ChipTabsContent value="progress" className={TAB_PANEL_CLASS}>
          <PortfolioProgressTab plant={plant} onPlantAction={onPlantAction} />
        </ChipTabsContent>

        <ChipTabsContent value="stocks" className={TAB_PANEL_CLASS}>
          <PortfolioStocksTab
            portfolio={portfolio}
            linkedAccounts={linkedAccounts}
            prices={prices}
            validation={validation}
            onEditAllocation={(id) => setEditing({ kind: "allocation", id })}
            onAdd={() => setEditing({ kind: "add-allocation" })}
            onImport={() => setEditing({ kind: "import-allocations" })}
          />
        </ChipTabsContent>

        <ChipTabsContent value="accounts" className={TAB_PANEL_CLASS}>
          <PortfolioAccountsTab
            portfolio={portfolio}
            linkedAccounts={linkedAccounts}
            accountStatuses={accountStatuses}
          />
        </ChipTabsContent>

        <ChipTabsContent value="goals" className={TAB_PANEL_CLASS}>
          <PortfolioGoalsTab
            goals={goals}
            onOpenGoal={(goal) => push("PortfolioGoal", { id: portfolio.id, goal })}
          />
        </ChipTabsContent>
      </ChipTabsRoot>

      <HeaderAction>
        <ActionButton
          variant="ghost"
          size="small"
          aria-label="포트폴리오 수정"
          onClick={() => setEditing({ kind: "settings" })}
        >
          수정
        </ActionButton>
      </HeaderAction>

      <PortfolioSettingsSheet
        key={`settings-${editing?.kind === "settings"}`}
        {...sheetProps(editing?.kind === "settings")}
        portfolio={portfolio}
        onRename={(name) => updatePortfolio(portfolio.id, "name", name)}
        onDelete={deletePortfolio}
      />
      <EditDriftThresholdSheet
        key={`drift-${editing?.kind === "drift"}`}
        {...sheetProps(editing?.kind === "drift")}
        mode={portfolio.driftMode}
        value={portfolio.driftThresholdPercent}
        exampleTarget={exampleTargetPercent(portfolio.allocations)}
        notify={getStorageMode() === "cloud" ? !mutedPortfolioIds.includes(portfolio.id) : null}
        onSave={(mode, value, notify) => {
          setDriftMode(portfolio.id, mode);
          setDriftThreshold(portfolio.id, value);
          if (notify !== null) setPortfolioNotify(portfolio.id, notify);
        }}
      />
      <EditPlantGoalSheet
        key={`plant-goal-${editing?.kind === "plant-goal"}`}
        {...sheetProps(editing?.kind === "plant-goal")}
        progress={progress}
        valuation={plant}
        onSave={(amount) => setPlantGoal(portfolio.id, amount, plant)}
      />
      <PlantSeasonSheet
        key={`plant-season-${editing?.kind === "plant-season"}`}
        {...sheetProps(editing?.kind === "plant-season")}
        {...plantSeasonSheetText(
          editing?.kind === "plant-season" ? editing.harvestedWish : undefined
        )}
        initialKind={plant.kind}
        initialWish={progress.wish}
        progress={progress}
        valuation={plant}
        onSave={(input) => {
          plantSeed(portfolio.id, input, plant);
        }}
      />
      <EditPlantWishSheet
        key={`plant-wish-${editing?.kind === "plant-wish"}`}
        {...sheetProps(editing?.kind === "plant-wish")}
        progress={progress}
        onSave={(wish) => setPlantWish(portfolio.id, wish)}
      />
      <ImportAllocationsSheet
        key={`import-${editing?.kind === "import-allocations"}`}
        {...sheetProps(editing?.kind === "import-allocations")}
        targetPortfolioId={portfolio.id}
        existingKeys={usedKeys}
        onImport={(items) =>
          items.forEach(({ stock, targetPercent }) =>
            addAllocation(portfolio.id, {
              market: stock.market,
              ticker: stock.ticker,
              name: stock.name,
              targetPercent,
            })
          )
        }
      />
      <AddAllocationFlow
        {...sheetProps(editing?.kind === "add-allocation")}
        disabledKeys={usedKeys}
        remainingPercent={100 - totalPct}
        onAdd={(stock, targetPercent) =>
          addAllocation(portfolio.id, {
            market: stock.market,
            ticker: stock.ticker,
            name: stock.name,
            targetPercent,
          })
        }
      />
      {editingAllocation && (
        <EditAllocationSheet
          key={editingAllocation.id}
          {...sheetProps(true)}
          allocation={editingAllocation}
          remainingPercent={100 - totalPct}
          onSave={(percent) =>
            updateAllocation(portfolio.id, editingAllocation.id, "targetPercent", percent)
          }
          onDelete={() => removeAllocation(portfolio.id, editingAllocation.id)}
        />
      )}
    </div>
  );
}
