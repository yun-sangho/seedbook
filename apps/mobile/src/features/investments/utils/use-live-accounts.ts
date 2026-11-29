"use client";

import { useMemo } from "react";
import type { InvestmentItem, ValuedAccount } from "../types/types";
import { withLiveValues } from "./live-account-value";
import { useStockPrices } from "./use-stock-prices";

/**
 * 계좌들에 지금 시세로 계산한 평가금액(`value`)을 붙인 목록 (표시용 — 저장하지 않는다).
 * 목록·합계가 계좌 상세와 같은 금액을 보이도록 쓴다.
 */
export function useLiveAccounts(accounts: InvestmentItem[]): ValuedAccount[] {
  const holdings = useMemo(() => accounts.flatMap((inv) => inv.holdings ?? []), [accounts]);
  const { prices } = useStockPrices(holdings);
  return useMemo(() => withLiveValues(accounts, prices), [accounts, prices]);
}
