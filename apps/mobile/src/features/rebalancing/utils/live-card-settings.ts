/**
 * 리밸런싱 진행 카드(잠금화면·다이내믹 아일랜드·Android 진행 알림) 설정 — 이 기기에만 둔다 (기기 저장소, 동기화하지
 * 않는다). 기본은 켜고 종목·수량을 보인다 (사용자 결정 2026-12-05). 설정 → 알림 "잠금화면" 에서 바꾼다.
 */

export const LIVE_CARD_ENABLED_KEY = "seedbook.rebalancing-live-card";
export const LIVE_CARD_HIDE_DETAILS_KEY = "seedbook.rebalancing-live-card.hide-details";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface LiveCardSettings {
  enabled: boolean;
  /** 종목·수량을 숨기고 남은 건수만 보인다. */
  hideDetails: boolean;
}

export function readLiveCardSettings(storage: KeyValueStorage): LiveCardSettings {
  try {
    return {
      enabled: storage.getItem(LIVE_CARD_ENABLED_KEY) !== "off",
      hideDetails: storage.getItem(LIVE_CARD_HIDE_DETAILS_KEY) === "on",
    };
  } catch {
    return { enabled: true, hideDetails: false };
  }
}

export function writeLiveCardSettings(storage: KeyValueStorage, next: LiveCardSettings): void {
  if (next.enabled) storage.removeItem(LIVE_CARD_ENABLED_KEY);
  else storage.setItem(LIVE_CARD_ENABLED_KEY, "off");
  if (next.hideDetails) storage.setItem(LIVE_CARD_HIDE_DETAILS_KEY, "on");
  else storage.removeItem(LIVE_CARD_HIDE_DETAILS_KEY);
}
