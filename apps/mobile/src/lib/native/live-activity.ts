import type { RebalancingLiveCard } from "@mobile/features/rebalancing/utils/live-card";

/**
 * 리밸런싱 진행 카드를 앱 밖에 띄운다 — 로컬 플러그인 `SeedbookLiveActivity` (`packages/native-plugins`).
 * iOS 는 라이브 액티비티(잠금화면·다이내믹 아일랜드, 16.2+), Android 는 진행 알림(16+ 는
 * Live Update 로 승격). 카드 한 장만 띄운다 — 다른 세션의 카드를 보이면 앞의 것은 닫힌다.
 * 브라우저·이 플러그인이 없는 바이너리(1.0.0)에서는 아무것도 하지 않는다.
 */

export const LIVE_ACTIVITY_PLUGIN = "SeedbookLiveActivity";

export interface LiveActivityStatus {
  /** 이 기기·OS 가 카드를 띄울 수 있는지 (iOS 16.2+, Android 는 늘). */
  supported: boolean;
  /** 사용자가 휴대폰 설정에서 허용했는지 (iOS 라이브 액티비티, Android 알림). */
  enabled: boolean;
}

export interface LiveActivityPlugin {
  status(): Promise<LiveActivityStatus>;
  /** 카드를 띄우거나 같은 세션이면 내용을 바꾼다. 사용자가 지운 카드(Android)는 다시 띄우지 않는다. */
  show(options: { card: RebalancingLiveCard; channelName: string }): Promise<unknown>;
  /** 떠 있는 카드를 바로 닫는다. */
  end(): Promise<unknown>;
  /** 떠 있는 카드의 세션 — 앱을 다시 켰을 때 이어서 갱신한다. */
  current(): Promise<{ sessionId?: string | null }>;
}

/** 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸서 넘긴다. 쓸 수 없으면 null. */
export type LoadLiveActivity = () => Promise<{ plugin: LiveActivityPlugin } | null>;

export const loadLiveActivity: LoadLiveActivity = async () => {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable(LIVE_ACTIVITY_PLUGIN)) {
    return null;
  }
  return { plugin: registerPlugin<LiveActivityPlugin>(LIVE_ACTIVITY_PLUGIN) };
};

/** 카드를 띄울 수 있는지. 플러그인이 없거나 물을 수 없으면 null. */
export async function liveActivityStatus(
  load: LoadLiveActivity = loadLiveActivity
): Promise<LiveActivityStatus | null> {
  try {
    const loaded = await load();
    return loaded ? await loaded.plugin.status() : null;
  } catch (error) {
    console.warn("[live-activity] 상태를 읽지 못했다", error);
    return null;
  }
}
