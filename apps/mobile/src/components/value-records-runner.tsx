import { useEffect } from "react";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useStockPriceStore } from "@mobile/features/investments/stores/stock-price-store";
import { liveAccountValue } from "@mobile/features/investments/utils/live-account-value";
import type { StockPricePoint } from "@mobile/features/investments/utils/use-stock-prices";
import { stockPriceKey } from "@mobile/features/investments/utils/use-stock-prices";
import { projectValueBaseline } from "@mobile/features/investments/utils/value-record-baseline";
import {
  type LocalDriftJudgement,
  type LocalValueState,
  recordLocalDrift,
  recordLocalValues,
} from "@mobile/features/investments/utils/value-records-storage";
import { refreshDriftSince } from "@mobile/features/portfolio/stores/drift-since-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { portfolioPlantEvaluation } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { resolvePortfolioAccounts } from "@mobile/features/portfolio/utils/resolve-portfolio-accounts";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { getStorageMode } from "@mobile/lib/storage-mode";

/** 보유 수량을 입력하는 동안 매번 쓰지 않도록, 마지막 변경 뒤 이만큼 기다렸다 기록한다. */
const RECORD_DELAY_MS = 1_000;

/**
 * local 모드의 계좌·포트폴리오 기록 (`features/investments/utils/value-records-storage.ts`).
 *
 *   - 계좌·보유·현금·포트폴리오 연결·기준·리밸런싱이 바뀌면 바뀐 것마다 한 줄씩 쌓는다 (총액은 화면과 같은 지금 시세).
 *   - 앱을 열 때·다시 볼 때, 그리고 그동안 시세가 들어오면 오늘 자동 반영 줄을 지금 값으로 고친다. 앱을 열지 않은 날은
 *     줄이 없다 — 지난 날을 채우지 않는다.
 *
 *   - 그때마다 비중 판정으로 이탈 줄(“기준 벗어남”·“기준 안으로”)을 쓰고 식물 시듦의 이탈일을 다시 읽는다
 *     (`recordLocalDrift` — 이탈은 장중 시세로도 시작하고, 끝은 종가로만).
 *
 * cloud 모드는 서버가 기록하므로 비교 기준만 지운다 — local 로 돌아와도 cloud 동안 바뀐 것을 이 기기의 줄로 만들지
 * 않는다. 이탈일은 앱을 열 때·다시 볼 때 서버에서 받는다. store 가 하이드레이션된 뒤(`HydrationGate` 안)에 그린다.
 */
export function ValueRecordsRunner() {
  useEffect(() => {
    if (getStorageMode() !== "local") {
      void recordLocalValues(null).catch(warn);
      const refresh = () => void refreshDriftSince().catch(warn);
      refresh();
      const onVisible = () => document.visibilityState === "visible" && refresh();
      document.addEventListener("visibilitychange", onVisible);
      return () => document.removeEventListener("visibilitychange", onVisible);
    }

    let actionTimer: ReturnType<typeof setTimeout> | null = null;
    let autoTimer: ReturnType<typeof setTimeout> | null = null;
    const record = (auto: boolean) => {
      if (actionTimer) clearTimeout(actionTimer);
      actionTimer = null;
      if (auto && autoTimer) clearTimeout(autoTimer);
      if (auto) autoTimer = null;
      return recordLocalValues(currentState(), { auto })
        .then(() => recordLocalDrift(currentDriftJudgements()))
        .then(() => refreshDriftSince())
        .catch(warn);
    };
    const openAndRecord = () => {
      ensureHoldingPrices();
      void record(true);
    };

    openAndRecord();

    const scheduleAction = () => {
      if (actionTimer) clearTimeout(actionTimer);
      actionTimer = setTimeout(() => void record(false), RECORD_DELAY_MS);
    };
    // 시세가 들어오면 오늘 자동 반영 줄을 그 값으로 (여러 종목이 차례로 와도 한 번).
    const scheduleAuto = () => {
      if (autoTimer) clearTimeout(autoTimer);
      autoTimer = setTimeout(() => void record(true), RECORD_DELAY_MS);
    };
    const unsubscribes = [
      useInvestmentStore.subscribe((s, p) => s.investments !== p.investments && scheduleAction()),
      usePortfolioStore.subscribe((s, p) => s.portfolios !== p.portfolios && scheduleAction()),
      useRebalancingStore.subscribe((s, p) => s.sessions !== p.sessions && scheduleAction()),
      useStockPriceStore.subscribe((s, p) => s.entries !== p.entries && scheduleAuto()),
    ];
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") openAndRecord();
      // 앱이 백그라운드로 가면 곧 멈출 수 있다 — 기다리던 기록을 바로 남긴다.
      else if (actionTimer) void record(false);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      for (const unsubscribe of unsubscribes) unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (autoTimer) clearTimeout(autoTimer);
      if (actionTimer) void record(false);
    };
  }, []);

  return null;
}

/** 지금 store 의 상태와 계좌별 지금 총액 (캐시된 시세 — 화면과 같은 값), 투자원금의 합. */
function currentState(): LocalValueState {
  const investments = useInvestmentStore.getState().investments;
  const prices = currentPrices();
  return {
    baseline: projectValueBaseline(
      investments,
      usePortfolioStore.getState().portfolios,
      useRebalancingStore.getState().sessions
    ),
    accountTotals: new Map(investments.map((inv) => [inv.id, liveAccountValue(inv, prices)])),
    principal: investments.reduce((sum, inv) => sum + (inv.principal || 0), 0),
  };
}

/** 포트폴리오마다 지금 비중 판정 (화면과 같은 캐시된 시세). 종가 여부는 연결 계좌 종목의 시세가 모두 종가인지. */
function currentDriftJudgements(): Map<string, LocalDriftJudgement> {
  const investments = useInvestmentStore.getState().investments;
  const prices = currentPrices();
  const judgements = new Map<string, LocalDriftJudgement>();
  for (const portfolio of usePortfolioStore.getState().portfolios) {
    const evaluation = portfolioPlantEvaluation(portfolio, investments, prices);
    const closing = resolvePortfolioAccounts(portfolio, investments)
      .flatMap((account) => account.holdings ?? [])
      .every((h) => prices.get(stockPriceKey(h.market, h.ticker))?.kind !== "realtime");
    judgements.set(portfolio.id, {
      state: evaluation.rebalancing,
      pricesComplete: evaluation.pricesComplete,
      closing,
      name: portfolio.name,
      totalValue: evaluation.value,
      legacyDriftSince: portfolio.driftSince,
    });
  }
  return judgements;
}

/** 캐시된 시세 (화면과 같은 값). */
function currentPrices(): Map<string, StockPricePoint> {
  const prices = new Map<string, StockPricePoint>();
  for (const [key, entry] of Object.entries(useStockPriceStore.getState().entries)) {
    if (entry.point) prices.set(key, entry.point);
  }
  return prices;
}

/** 보유 종목 시세를 받아 둔다 (캐시가 신선하면 묻지 않는다). */
function ensureHoldingPrices() {
  const keys = useInvestmentStore
    .getState()
    .investments.flatMap((inv) => inv.holdings)
    .filter((h) => h.market && h.ticker)
    .map((h) => stockPriceKey(h.market, h.ticker));
  if (keys.length > 0) useStockPriceStore.getState().ensurePrices([...new Set(keys)]);
}

function warn(error: unknown) {
  console.warn("[seedbook] value records", error);
}
