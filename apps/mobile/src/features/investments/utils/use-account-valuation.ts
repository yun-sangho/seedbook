"use client";

import { useMemo } from "react";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import type { InvestmentItem } from "../types/types";
import { computeAccountValuation } from "./compute-account-valuation";
import { sortHoldings } from "./sort-holdings";
import { useStockPrices } from "./use-stock-prices";

/**
 * 투자 계좌 하나의 시세 기반 평가액 (보유 종목 × 시세 + 현금). 평가금액은 저장하지 않는다 — 화면마다 이 값을
 * 계산해 보여 준다 (목록·합계는 `liveAccountValue`, 같은 규칙).
 */
export function useAccountValuation(item: InvestmentItem) {
  const holdingsSortOption = usePreferencesStore((state) => state.holdingsSortOption);

  const holdings = useMemo(() => item.holdings ?? [], [item.holdings]);
  const cashItems = useMemo(() => item.cashItems ?? [], [item.cashItems]);

  const { prices, isLoading: pricesLoading } = useStockPrices(holdings);

  const valuation = useMemo(
    () => computeAccountValuation(holdings, cashItems, prices),
    [holdings, cashItems, prices]
  );

  // 가격 정보가 없는 종목은 항상 맨 뒤로 밀어 순서가 흔들리는 것을 방지한다.
  const sortedHoldings = useMemo(
    () => sortHoldings(holdings, prices, holdingsSortOption),
    [holdings, prices, holdingsSortOption]
  );

  return {
    ...valuation,
    holdings,
    cashItems,
    sortedHoldings,
    prices,
    pricesLoading,
  };
}
