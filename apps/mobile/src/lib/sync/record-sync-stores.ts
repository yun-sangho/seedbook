"use client";

import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { RECORD_STORE_KEYS, type RecordStoreKey } from "./v2/store-records";

/**
 * 기기 레코드에 두는 store 들. 동기화가 레코드를 바꾸면 그 store 를 다시 읽는다 — `record-sync.ts` 는
 * store 보다 먼저 읽히므로(hybrid-storage) store 를 import 하지 않고 여기에 따로 둔다.
 */
const RECORD_STORES: Record<
  RecordStoreKey,
  { persist: { hasHydrated(): boolean; rehydrate(): Promise<void> | void } }
> = {
  "investment-storage": useInvestmentStore,
  "portfolio-storage": usePortfolioStore,
  "rebalancing-storage": useRebalancingStore,
};

/** 레코드에서 다시 읽는다. 아직 처음 읽기 전인 store 는 그대로 둔다 (곧 최신 레코드를 읽는다). */
export function rehydrateRecordStores(keys: RecordStoreKey[]): void {
  for (const key of keys) {
    const store = RECORD_STORES[key];
    if (store.persist.hasHydrated()) void store.persist.rehydrate();
  }
}

/**
 * 모든 레코드 store 를 기기 레코드에서 다시 읽고 끝날 때까지 기다린다 — 새로고침 없이 저장 방식을 바꾼
 * 뒤 (가입 중 클라우드 선택, `lib/storage-choice.ts`) 합치기가 받은 레코드로 화면을 그린다.
 */
export async function rehydrateAllRecordStores(): Promise<void> {
  await Promise.all(
    RECORD_STORE_KEYS.map((key) => {
      const store = RECORD_STORES[key];
      return store.persist.hasHydrated() ? store.persist.rehydrate() : undefined;
    })
  );
}
