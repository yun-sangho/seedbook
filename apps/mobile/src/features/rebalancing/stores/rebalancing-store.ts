"use client";

import { requestNotificationAsk } from "@mobile/features/notifications/utils/notification-asks";
import { createHybridStorage } from "@mobile/lib/hybrid-storage";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";
import { uuidv7 } from "@seedbook/domain/uuid-v7";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RebalancingSession, RebalancingStock } from "../types/types";
import {
  cancelRebalancingTaskOrder,
  completeRebalancing,
  completeRebalancingTaskWith,
  fillRebalancingTaskOrder,
  orderRebalancingTaskWith,
  toggleRebalancingTask,
} from "../utils/rebalancing-session";

/**
 * 새 리밸런싱 — 지금은 계좌 하나. 할 일·유지 종목 id 는 스토어가 정한다 (`rebalancingTaskIdFor`), 주문은
 * 아직 없다.
 */
export type StartRebalancingInput = Omit<
  RebalancingSession,
  "id" | "status" | "startedAt" | "endedAt" | "stopReason" | "tasks"
> & { tasks: Array<Omit<RebalancingSession["tasks"][number], "orders">> };

interface RebalancingState {
  /** 최근에 시작한 것이 앞. 진행 중 / 완료 기록이 함께 들어 있다. */
  sessions: RebalancingSession[];

  /** 새 리밸런싱을 시작하고 id 를 돌려준다. */
  startRebalancing: (input: StartRebalancingInput) => string;
  toggleTask: (sessionId: string, taskId: string) => void;
  /** 실제로 사고판 수량·가격과 함께 완료로 기록한다 (이미 완료했으면 값을 바꾼다). */
  completeTaskWith: (
    sessionId: string,
    taskId: string,
    executedQuantity: number,
    executedPrice: number
  ) => void;
  /** 증권사에 넣은 주문 수량·가격을 기록한다 (이미 주문했으면 값을 바꾼다). */
  orderTaskWith: (
    sessionId: string,
    taskId: string,
    orderedQuantity: number,
    orderedPrice: number
  ) => void;
  /**
   * 주문의 체결을 기록한다. 주문 수량에 못 미치면 부분 체결로 쌓고 잔량은 주문 중으로 둔다.
   */
  fillTaskOrder: (sessionId: string, taskId: string, quantity: number, price: number) => void;
  /** 주문을 취소해 대기로 돌린다. 부분 체결됐으면 잔량만 취소해 체결된 만큼으로 체결을 마친다. */
  cancelTaskOrder: (sessionId: string, taskId: string) => void;
  /**
   * 끝낸다 (다 체결했으면 완료, 아니면 중단). 계좌에 반영했으면 결과 비중에 쓴 가격(할 일·유지 종목 id →
   * 가격)을 함께 남긴다.
   */
  completeRebalancing: (
    sessionId: string,
    resultPrices?: ReadonlyMap<string, number> | null
  ) => void;
  removeRebalancing: (sessionId: string) => void;
}

export const useRebalancingStore = create<RebalancingState>()(
  persist(
    (set) => ({
      sessions: [],

      startRebalancing: (input) => {
        const startedAt = new Date().toISOString();
        const id = uuidv7(Date.parse(startedAt));
        const withId = <T extends RebalancingStock>(row: T): T => ({
          ...row,
          id: rebalancingTaskIdFor(rebalancingAccountIdFor(id, row.accountId), row.allocationId),
        });
        const session: RebalancingSession = {
          ...input,
          id,
          status: "in_progress",
          tasks: input.tasks.map((task) => withId({ ...task, orders: [] })),
          holds: input.holds.map(withId),
          startedAt,
          endedAt: null,
          stopReason: null,
        };
        set((state) => ({ sessions: [session, ...state.sessions] }));
        requestNotificationAsk("rebalancing");
        return id;
      },

      toggleTask: (sessionId, taskId) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? toggleRebalancingTask(s, taskId) : s
          ),
        }));
      },

      completeTaskWith: (sessionId, taskId, executedQuantity, executedPrice) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? completeRebalancingTaskWith(s, taskId, executedQuantity, executedPrice)
              : s
          ),
        }));
      },

      orderTaskWith: (sessionId, taskId, orderedQuantity, orderedPrice) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? orderRebalancingTaskWith(s, taskId, orderedQuantity, orderedPrice)
              : s
          ),
        }));
      },

      fillTaskOrder: (sessionId, taskId, quantity, price) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? fillRebalancingTaskOrder(s, taskId, quantity, price) : s
          ),
        }));
      },

      cancelTaskOrder: (sessionId, taskId) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? cancelRebalancingTaskOrder(s, taskId) : s
          ),
        }));
      },

      completeRebalancing: (sessionId, resultPrices = null) => {
        const now = new Date().toISOString();
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId ? completeRebalancing(s, now, resultPrices) : s
          ),
        }));
      },

      removeRebalancing: (sessionId) => {
        set((state) => ({ sessions: state.sessions.filter((s) => s.id !== sessionId) }));
      },
    }),
    {
      // 기기 레코드에 둔다 (`lib/hybrid-storage.ts`, cloud 모드면 동기화 v2).
      name: "rebalancing-storage",
      storage: createJSONStorage(() => createHybridStorage("rebalancing-storage")),
      partialize: (state) => ({ sessions: state.sessions }),
    }
  )
);
