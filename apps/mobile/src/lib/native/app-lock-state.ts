import { create } from "zustand";

/**
 * 앱 잠금 화면이 앱을 가리고 있는지 (`AppLockOverlay` 가 정한다). 앱을 새로 그릴 때 잠글지 정하기 전(생체 인증을 쓸 수
 * 있는지 묻는 중)도 가린 것으로 본다 — 그동안 온 딥링크는 잠금이 풀린 뒤 연다 (`AppLinkRunner`).
 */
export const useAppLockState = create<{ covered: boolean }>(() => ({ covered: true }));

export function setAppCovered(covered: boolean) {
  useAppLockState.setState({ covered });
}
