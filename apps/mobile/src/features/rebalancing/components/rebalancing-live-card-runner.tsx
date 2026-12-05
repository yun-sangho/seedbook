import { useEffect } from "react";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { loadLiveActivity } from "@mobile/lib/native/live-activity";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { m } from "@seedbook/domain/copy";
import { useRebalancingStore } from "../stores/rebalancing-store";
import type { RebalancingSession } from "../types/types";
import { holdingQuantityFor } from "../utils/holding-quantity";
import { rebalancingLiveCard } from "../utils/live-card";
import { type LiveCardSettings, readLiveCardSettings } from "../utils/live-card-settings";
import { createLiveCardSync, type LiveCardSync } from "../utils/live-card-sync";
import { sessionAccountId } from "../utils/rebalancing-session";
import { sortRebalancingTasks } from "../utils/sort-rebalancing-tasks";
import { rebalancingCashOutlook } from "../utils/trade-cash-check";

/** 지금 계정의 카드 동기화. 플러그인이 없는 곳(브라우저·옛 바이너리)·로그인 전에는 null. */
let activeSync: LiveCardSync | null = null;

/** 진행 중인 리밸런싱 화면을 열었다 — 그 리밸런싱의 카드를 띄운다. */
export function followRebalancingLiveCard(sessionId: string): void {
  void activeSync?.follow(sessionId);
}

/** 단계 화면에서 거래를 골랐다 (null 이면 추천 단계) — 카드도 그 거래를 보인다. */
export function focusRebalancingLiveCardTask(sessionId: string, taskId: string | null): void {
  void activeSync?.focus(sessionId, taskId);
}

/** 카드 설정을 바꿨다 — 지금 카드에 반영한다. */
export function refreshRebalancingLiveCard(): void {
  void activeSync?.refresh();
}

/** 단계 화면과 같은 순서·같은 주문가능금액으로 카드를 만든다 (`rebalancing-session-mobile.tsx`). */
function buildCard(
  session: RebalancingSession,
  settings: LiveCardSettings,
  focusTaskId: string | null
) {
  const accountId = sessionAccountId(session);
  const account = useInvestmentStore.getState().investments.find((inv) => inv.id === accountId);
  const sort = usePreferencesStore.getState().rebalancingTaskSort;
  const tasks = sortRebalancingTasks(session.tasks, sort, (task) =>
    holdingQuantityFor(account?.holdings ?? [], task)
  );
  return rebalancingLiveCard({
    session,
    tasks,
    available: account ? rebalancingCashOutlook(account, session).now : null,
    showDetails: !settings.hideDetails,
    focusTaskId,
  });
}

/**
 * 리밸런싱 진행 카드(iOS 라이브 액티비티·Android 진행 알림)를 앱 상태에 맞춘다 (`live-card-sync.ts`).
 * 로그인한 계정 안에서만 그린다 — 빠지면(로그아웃·계정 전환) 카드를 닫는다. 서버 문구가 바뀌면 카드 글자도 다시 만든다.
 */
export function RebalancingLiveCardRunner() {
  const copyVersion = useCopyVersion();
  useEffect(() => {
    // 문구가 바뀌었다 — 같은 카드라도 글자가 달라졌을 수 있다 (내용이 같으면 sync 가 보내지 않는다).
    void copyVersion;
    void activeSync?.refresh();
  }, [copyVersion]);

  useEffect(() => {
    let cancelled = false;
    let sync: LiveCardSync | null = null;
    const unsubscribers: Array<() => void> = [];

    void loadLiveActivity()
      .then((loaded) => {
        if (cancelled || !loaded) return;
        sync = createLiveCardSync({
          plugin: loaded.plugin,
          channelName: () => m.rebalancing_live_channel_name(),
          sessions: () => useRebalancingStore.getState().sessions,
          settings: () => readLiveCardSettings(getDeviceStorage()),
          buildCard,
        });
        activeSync = sync;
        const refresh = () => void sync?.refresh();
        unsubscribers.push(
          useRebalancingStore.subscribe(refresh),
          useInvestmentStore.subscribe(refresh),
          usePreferencesStore.subscribe(refresh)
        );
        void sync.adopt();
      })
      .catch((error) => console.warn("[live-card] 플러그인을 불러오지 못했다", error));

    return () => {
      cancelled = true;
      for (const unsubscribe of unsubscribers) unsubscribe();
      if (sync && activeSync === sync) activeSync = null;
      void sync?.stop();
    };
  }, []);
  return null;
}
