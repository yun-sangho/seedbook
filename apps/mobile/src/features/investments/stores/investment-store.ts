import { createHybridStorage } from "@mobile/lib/hybrid-storage";
import { getNextColor as getNextColorUtil } from "@mobile/utils/color-selection";
import { parseNumericString } from "@mobile/utils/number-format";
import type { AccountKind } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { uuidv7 } from "@seedbook/domain/uuid-v7";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  ACCOUNT_COLORS,
  COLOR_FAMILIES,
  DEFAULT_ACCOUNT_COLOR,
  NEW_ACCOUNT_COUNTRY,
} from "../types/constants";
import type { CashItem, InvestmentItem, StockHolding } from "../types/types";
import { defaultAccountName } from "../utils/account-kind";
import type { HoldingSeed } from "../utils/holding-seeds";

export type { HoldingsSortOption } from "@seedbook/domain/holdings-sort";

/** 새 예수금 항목의 이름. 부를 때마다 읽는다 — 받은 문구로 바뀐다 (`lib/live-copy.ts`). */
export function defaultCashLabel(): string {
  return m.common_cash_label_default();
}

// 계좌마다 기본으로 두는 예수금 항목
const createDefaultCashItem = (amount = 0): CashItem => ({
  id: uuidv7(),
  label: defaultCashLabel(),
  amount,
});

// 사용 가능한 색상을 반환하는 헬퍼 함수
const getNextColor = (existingInvestments: InvestmentItem[]): string => {
  const usedColors = existingInvestments.map((inv) => inv.color).filter(Boolean);
  return getNextColorUtil(usedColors, ACCOUNT_COLORS, COLOR_FAMILIES);
};

/** 새 계좌를 만들 때 함께 정하는 값. */
export interface NewAccountOptions {
  name?: string;
  holdings?: HoldingSeed[];
  cashAmount?: number;
}

// 투자 정보 상태 인터페이스
interface InvestmentState {
  // 데이터
  investments: InvestmentItem[];

  /**
   * 새 계좌를 맨 앞에 추가하고 id 를 돌려준다. `name` 이 비어 있으면 기본 이름, `holdings` 는 시작 종목,
   * `cashAmount` 는 기본 예수금 항목의 금액 (원).
   */
  addInvestmentWithType: (kind: AccountKind, options?: NewAccountOptions) => string;
  removeInvestment: (id: string) => void;
  updateInvestment: (
    id: string,
    field: "accountName" | "color" | "principal",
    value: string | number
  ) => void;
  addStockHolding: (
    investmentId: string,
    initial?: {
      market: string;
      ticker: string;
      name: string;
      quantity: number;
    }
  ) => void;
  updateStockHolding: (
    investmentId: string,
    holdingId: string,
    field: keyof StockHolding,
    value: string | number
  ) => void;
  removeStockHolding: (investmentId: string, holdingId: string) => void;
  addCashItem: (investmentId: string, initial?: { label: string; amount: number }) => void;
  updateCashItem: (
    investmentId: string,
    cashItemId: string,
    field: keyof CashItem,
    value: string | number
  ) => void;
  removeCashItem: (investmentId: string, cashItemId: string) => void;
  /** 같은 id 의 계좌를 통째로 바꾼다 (리밸런싱 반영처럼 여러 필드를 한 번에 고칠 때). */
  replaceInvestment: (item: InvestmentItem) => void;
  resetStore: () => void;
}

// 관계형 DB 구조와 호환되도록 정규화된 형태로 저장하기 위한 상태
export const useInvestmentStore = create<InvestmentState>()(
  persist(
    (set, get) => ({
      investments: [],

      addInvestmentWithType: (kind, options) => {
        const { investments } = get();
        const newId = uuidv7();
        const newColor = getNextColor(investments);

        set({
          investments: [
            {
              id: newId,
              accountName:
                options?.name?.trim() ||
                defaultAccountName(NEW_ACCOUNT_COUNTRY, kind, investments.length + 1),
              country: NEW_ACCOUNT_COUNTRY,
              accountKind: kind,
              principal: 0,
              holdings: (options?.holdings ?? []).map((seed) => ({
                ...seed,
                id: uuidv7(),
              })),
              // 모든 계좌는 예수금 항목 하나를 기본으로 가진다.
              cashItems: [createDefaultCashItem(options?.cashAmount ?? 0)],
              color: newColor,
            },
            ...investments,
          ],
        });
        return newId;
      },

      removeInvestment: (id) => {
        set((state) => ({
          investments: state.investments.filter((item) => item.id !== id),
        }));
      },

      updateInvestment: (id, field, value) => {
        set((state) => ({
          investments: state.investments.map((item) => {
            if (item.id !== id) return item;
            if (field === "principal") {
              const principal = typeof value === "string" ? parseNumericString(value) : value;
              return { ...item, principal };
            }
            return { ...item, [field]: String(value) };
          }),
        }));
      },

      addStockHolding: (investmentId, initial) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            const newHolding: StockHolding = {
              id: uuidv7(),
              market: initial?.market ?? "",
              ticker: initial?.ticker ?? "",
              name: initial?.name ?? "",
              quantity: initial?.quantity ?? 0,
            };
            return { ...item, holdings: [...item.holdings, newHolding] };
          });
          return { investments: updatedInvestments };
        });
      },

      updateStockHolding: (investmentId, holdingId, field, value) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            const updatedHoldings = item.holdings.map((h) => {
              if (h.id !== holdingId) return h;
              if (field === "quantity") {
                const num = typeof value === "string" ? parseNumericString(value) : value;
                return { ...h, quantity: num };
              }
              return { ...h, [field]: value };
            });
            return { ...item, holdings: updatedHoldings };
          });
          return { investments: updatedInvestments };
        });
      },

      removeStockHolding: (investmentId, holdingId) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            return { ...item, holdings: item.holdings.filter((h) => h.id !== holdingId) };
          });
          return { investments: updatedInvestments };
        });
      },

      addCashItem: (investmentId, initial) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            const existing = item.cashItems ?? [];
            const newCashItem: CashItem = {
              id: uuidv7(),
              label: initial?.label ?? defaultCashLabel(),
              amount: initial?.amount ?? 0,
            };
            return { ...item, cashItems: [...existing, newCashItem] };
          });
          return { investments: updatedInvestments };
        });
      },

      updateCashItem: (investmentId, cashItemId, field, value) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            const existing = item.cashItems ?? [];
            const updatedCashItems = existing.map((c) => {
              if (c.id !== cashItemId) return c;
              if (field === "amount") {
                const num =
                  typeof value === "string" ? (value ? parseNumericString(value) : 0) : value;
                return { ...c, amount: num };
              }
              return { ...c, [field]: value };
            });
            return { ...item, cashItems: updatedCashItems };
          });
          return { investments: updatedInvestments };
        });
      },

      removeCashItem: (investmentId, cashItemId) => {
        set((state) => {
          const updatedInvestments = state.investments.map((item) => {
            if (item.id !== investmentId) return item;
            const existing = item.cashItems ?? [];
            return { ...item, cashItems: existing.filter((c) => c.id !== cashItemId) };
          });
          return { investments: updatedInvestments };
        });
      },

      replaceInvestment: (item) => {
        set((state) => ({
          investments: state.investments.map((inv) => (inv.id === item.id ? item : inv)),
        }));
      },

      resetStore: () => {
        set({ investments: [] });
      },
    }),
    {
      // 기기 레코드에 둔다 (`lib/hybrid-storage.ts`). persist version 은 두지 않는다 — 모양은 레코드 정의가 정한다.
      name: "investment-storage",
      storage: createJSONStorage(() => createHybridStorage("investment-storage")),
      // 보유 종목 정렬 같은 화면 설정은 계정 설정(`lib/preferences-store.ts`)에 둔다.
      partialize: (state) => ({ investments: state.investments }),
      // 예전 버전이 계좌와 함께 저장한 보유 종목 정렬은 버린다 (지금은 계정 설정).
      merge: (persisted, current) => {
        const { holdingsSortOption: _, ...saved } = (persisted ??
          {}) as Partial<InvestmentState> & {
          holdingsSortOption?: unknown;
        };
        return { ...current, ...saved };
      },
      onRehydrateStorage: () => (state) => {
        // color 누락 방어 — 이전 버전에서 추가되지 않은 투자 계좌가 있을 수 있음
        if (state) {
          state.investments = state.investments.map((inv, index) => ({
            ...inv,
            color:
              inv.color || ACCOUNT_COLORS[index % ACCOUNT_COLORS.length] || DEFAULT_ACCOUNT_COLOR,
            holdings: inv.holdings ?? [],
            cashItems: inv.cashItems ?? [],
          }));
        }
      },
    }
  )
);
