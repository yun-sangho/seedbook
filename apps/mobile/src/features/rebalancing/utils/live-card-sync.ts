import type { LiveActivityPlugin } from "@mobile/lib/native/live-activity";
import type { RebalancingSession } from "../types/types";
import type { RebalancingLiveCard } from "./live-card";
import type { LiveCardSettings } from "./live-card-settings";
import { isRebalancingCompleted } from "./rebalancing-session";

/**
 * 리밸런싱 진행 카드를 앱 상태에 맞춘다.
 *
 * - 카드는 사용자가 진행 중인 리밸런싱 화면을 열 때(`follow`) 띄운다 — 오래 둔 리밸런싱이 앱을 열 때마다 뜨지 않게.
 * - 그 뒤 store 가 바뀌면(`refresh`) 같은 카드의 내용을 바꾸고, 끝나거나 지워지거나 설정을 끄면 닫는다.
 * - 앱을 다시 켜면 떠 있는 카드를 이어받는다(`adopt`) — iOS 라이브 액티비티는 앱이 꺼져도 남아 있다.
 * - 내용이 그대로면 다시 보내지 않는다 (시세·예수금이 바뀌어도 카드가 같으면 조용히).
 *
 * 카드에 보이는 거래는 앱 단계 화면을 따른다 — 단계를 고르면(`focus`) 카드도 그 거래로 바뀐다.
 */
export interface LiveCardSyncDeps {
  plugin: LiveActivityPlugin;
  channelName: () => string;
  sessions: () => RebalancingSession[];
  settings: () => LiveCardSettings;
  /** 세션의 카드 내용 (단계 화면과 같은 순서). `focusTaskId` 가 null 이면 추천 단계를 보인다. */
  buildCard: (
    session: RebalancingSession,
    settings: LiveCardSettings,
    focusTaskId: string | null
  ) => RebalancingLiveCard;
}

export interface LiveCardSync {
  follow(sessionId: string): Promise<void>;
  /** 앱 단계 화면에서 거래를 골랐다 (null 이면 추천 단계). */
  focus(sessionId: string, taskId: string | null): Promise<void>;
  refresh(): Promise<void>;
  adopt(): Promise<void>;
  /** 로그아웃·계정 전환 — 카드를 닫고 잊는다. */
  stop(): Promise<void>;
}

export function createLiveCardSync(deps: LiveCardSyncDeps): LiveCardSync {
  /** 카드를 따라갈 세션. null 이면 카드를 띄우지 않는다. */
  let followed: string | null = null;
  /** 카드가 떠 있을 수 있는지 — 이 실행에서 띄웠거나 이전 실행의 카드를 이어받았다. */
  let shown = false;
  /** 앱 단계 화면이 보는 거래 (followed 세션 안). null 이면 추천 단계. */
  let focusTaskId: string | null = null;
  /** 마지막으로 보낸 내용. 이어받은 카드는 내용을 모르므로 null. */
  let lastPayload: string | null = null;
  // 앞선 호출이 끝난 뒤에 다음을 보낸다 — 빠르게 여러 번 기록해도 순서가 바뀌지 않게.
  let queue: Promise<void> = Promise.resolve();
  const serial = (task: () => Promise<void>) => {
    queue = queue.then(task).catch((error) => {
      console.warn("[live-card] 카드를 바꾸지 못했다", error);
    });
    return queue;
  };

  const end = async () => {
    followed = null;
    focusTaskId = null;
    if (!shown) return;
    shown = false;
    lastPayload = null;
    await deps.plugin.end();
  };

  const apply = async () => {
    if (followed === null) return;
    const settings = deps.settings();
    const session = deps.sessions().find((s) => s.id === followed);
    if (!settings.enabled || !session || isRebalancingCompleted(session)) {
      await end();
      return;
    }
    const card = deps.buildCard(session, settings, focusTaskId);
    const payload = JSON.stringify(card);
    if (shown && payload === lastPayload) return;
    // 다른 세션의 카드가 떠 있으면 네이티브가 그것을 닫고 이 카드를 띄운다.
    await deps.plugin.show({ card, channelName: deps.channelName() });
    shown = true;
    lastPayload = payload;
  };

  return {
    follow: (sessionId) =>
      serial(async () => {
        if (followed !== sessionId) focusTaskId = null;
        followed = sessionId;
        await apply();
      }),
    focus: (sessionId, taskId) =>
      serial(async () => {
        if (followed !== sessionId) return;
        focusTaskId = taskId;
        await apply();
      }),
    refresh: () => serial(apply),
    adopt: () =>
      serial(async () => {
        if (followed !== null) return;
        const { sessionId } = await deps.plugin.current();
        if (!sessionId) return;
        followed = sessionId;
        shown = true;
        lastPayload = null;
        await apply();
      }),
    stop: () => serial(end),
  };
}
