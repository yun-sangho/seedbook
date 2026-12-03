import { useEffect } from "react";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { projectBaseline } from "@mobile/features/investments/utils/account-value-events";
import { recordValueEvents } from "@mobile/features/investments/utils/account-value-events-storage";
import { projectHoldings } from "@mobile/features/investments/utils/account-value-history";
import {
  fillMissingSnapshots,
  recordHoldings,
  recordTodaySnapshots,
} from "@mobile/features/investments/utils/account-value-history-storage";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { projectPortfolioLinks } from "@mobile/features/portfolio/utils/portfolio-value-history";
import {
  fillMissingPortfolioSnapshots,
  recordPortfolioLinks,
  recordTodayPortfolioSnapshots,
} from "@mobile/features/portfolio/utils/portfolio-value-history-storage";
import { getStorageMode } from "@mobile/lib/storage-mode";

/** 보유 수량을 입력하는 동안 매번 쓰지 않도록, 마지막 변경 뒤 이만큼 기다렸다 기록한다. */
const RECORD_DELAY_MS = 1_000;

/**
 * local 모드의 계좌·포트폴리오 총액 일별 기록 (`features/investments/utils/account-value-history*.ts`,
 * `features/portfolio/utils/portfolio-value-history*.ts`).
 *
 *   - 보유 종목·현금이 바뀌면 그 보유 내역을, 포트폴리오 연결이 바뀌면 그 연결을 기기 이력에 남기고, 오늘 계좌·
 *     포트폴리오 기록을 지금 값으로 남긴다 (덮어쓴다 — 서버가 금액을 바꾼 push 뒤 남기는 것과 같다). 무엇이 바뀌었는지는
 *     변경 이벤트로 쌓는다 (`account-value-events*.ts`, 덮어쓰지 않는다).
 *   - 앱을 열 때와 다시 볼 때(백그라운드에서 돌아올 때) 마지막으로 채운 날 다음부터 어제까지를 채운다 — 서버의 매일
 *     23:59 기록과 같은 값(그날 마지막 보유 × 그날 종가)이고, 금액을 바꿔 남긴 날도 이때 그날 마지막 값으로 바뀐다.
 *     계좌 기록을 먼저 채우고, 포트폴리오 기록은 그날 연결된 계좌 기록을 더한다.
 *
 * cloud 모드는 서버가 기록하므로 "기록 중단" 만 남긴다 — 나중에 local 로 돌아와도 cloud 로 있던
 * 기간을 옛 보유 내역으로 채우지 않는다. store 가 하이드레이션된 뒤(`HydrationGate` 안)에 그린다.
 */
export function AccountValueHistoryRunner() {
  useEffect(() => {
    if (getStorageMode() !== "local") {
      void recordHoldings(null).catch(warn);
      void recordPortfolioLinks(null).catch(warn);
      void recordValueEvents(null).catch(warn);
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const record = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      const investments = useInvestmentStore.getState().investments;
      const portfolios = usePortfolioStore.getState().portfolios;
      const links = projectPortfolioLinks(
        portfolios,
        investments.map((inv) => inv.id)
      );
      const baseline = projectBaseline(
        investments,
        (accountId) => portfolios.find((p) => p.accountIds.includes(accountId))?.id ?? null
      );
      return (
        Promise.all([recordHoldings(projectHoldings(investments)), recordPortfolioLinks(links)])
          .then(([holdingsChanged, linksChanged]) => {
            if (!holdingsChanged && !linksChanged) return;
            // 금액이 바뀌었다 — 오늘 계좌 기록을 남긴 뒤 포트폴리오 기록이 그것을 더한다.
            return recordTodaySnapshots()
              .catch(warn)
              .then(() => recordTodayPortfolioSnapshots());
          })
          // 이벤트는 오늘 계좌 기록(바뀐 뒤 총액)을 읽으므로 그 뒤에.
          .then(() => recordValueEvents(baseline))
          .then(() => undefined)
      );
    };
    const recordAndFill = () =>
      void record()
        .then(() => fillMissingSnapshots())
        .then(() => fillMissingPortfolioSnapshots())
        .catch(warn);

    recordAndFill();

    const scheduleRecord = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void record().catch(warn), RECORD_DELAY_MS);
    };
    const unsubscribeInvestments = useInvestmentStore.subscribe((state, previous) => {
      if (state.investments !== previous.investments) scheduleRecord();
    });
    const unsubscribePortfolios = usePortfolioStore.subscribe((state, previous) => {
      if (state.portfolios !== previous.portfolios) scheduleRecord();
    });
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") recordAndFill();
      // 앱이 백그라운드로 가면 곧 멈출 수 있다 — 기다리던 기록을 바로 남긴다.
      else if (timer) void record().catch(warn);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      unsubscribeInvestments();
      unsubscribePortfolios();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (timer) void record().catch(warn);
    };
  }, []);

  return null;
}

function warn(error: unknown) {
  console.warn("[seedbook] account value history", error);
}
