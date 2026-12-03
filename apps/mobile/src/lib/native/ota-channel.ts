import { useEffect } from "react";
import type { AppBundleChannel } from "@seedbook/domain/app-bundle";
import { create } from "zustand";
import { getLiveUpdate, type LiveUpdate } from "./live-update";

/**
 * 지금 OTA 채널 (`lib/native/live-update.ts` 의 `channel()`) 을 화면이 같이 읽는 한 곳. 설정의 숨은 토글
 * (`AppVersionItem`) 이 바꾸면 앱바의 베타 배지(`OtaBetaBadge`)도 바로 바뀐다. 웹·OTA 를 쓰지 않는
 * 바이너리는 늘 null 이다.
 */
interface OtaChannelState {
  liveUpdate: LiveUpdate | null;
  channel: AppBundleChannel | null;
}

const useOtaChannelStore = create<OtaChannelState>(() => ({ liveUpdate: null, channel: null }));

let loading: Promise<void> | null = null;

/** 플러그인에서 채널을 한 번 읽는다 (여러 화면이 불러도 한 번). */
export function loadOtaChannel(): Promise<void> {
  loading ??= (async () => {
    const liveUpdate = await getLiveUpdate();
    const channel = (await liveUpdate?.channel().catch(() => null)) ?? null;
    if (!liveUpdate || !channel) return;
    useOtaChannelStore.setState({ liveUpdate, channel });
  })();
  return loading;
}

export function otaChannel(): AppBundleChannel | null {
  return useOtaChannelStore.getState().channel;
}

/** 지금 OTA 채널. OTA 를 쓰지 않으면 null. */
export function useOtaChannel(): AppBundleChannel | null {
  useEffect(() => {
    void loadOtaChannel();
  }, []);
  return useOtaChannelStore((state) => state.channel);
}

/**
 * 채널을 바꾸고 그 채널의 번들을 확인한다 (받은 번들은 다음 실행 때 뜬다). 플러그인이 바꾸지 못하면
 * 상태를 그대로 두고 false.
 */
export async function switchOtaChannel(next: AppBundleChannel): Promise<boolean> {
  const { liveUpdate } = useOtaChannelStore.getState();
  if (!liveUpdate) return false;
  try {
    await liveUpdate.setChannel(next);
  } catch (error) {
    console.warn("[live-update] 채널을 바꾸지 못했다", error);
    return false;
  }
  useOtaChannelStore.setState({ channel: next });
  void liveUpdate.check();
  return true;
}

export function __resetOtaChannelForTests(): void {
  loading = null;
  useOtaChannelStore.setState({ liveUpdate: null, channel: null });
}
