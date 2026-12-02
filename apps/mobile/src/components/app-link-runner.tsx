"use client";

import { useEffect } from "react";
import {
  openAppPath,
  openScreen,
  topScreenName,
  whenStackReady,
} from "@mobile/app/_stack/stack-control";
import { useOpenedBackupFileStore } from "@mobile/features/settings/stores/opened-backup-file-store";
import { type AppLink, appLinkGate } from "@mobile/lib/app-link";
import { useAppLockState } from "@mobile/lib/native/app-lock-state";

const BACKUP_SCREEN = "DataBackup";

/** 받은 링크를 연다 — 앱 경로는 그 화면, 백업 파일은 설정 → 백업 화면의 가져오기. */
export function openAppLink(link: AppLink) {
  whenStackReady(() => {
    if (link.type === "path") {
      openAppPath(link.path);
      return;
    }
    // 백업 화면을 보고 있었으면 그 화면이 받는다 (다시 쌓으면 닫히는 화면이 받아 사라진다). 아니면 화면을 먼저
    // 쌓고 넘긴다.
    if (topScreenName() === BACKUP_SCREEN) {
      useOpenedBackupFileStore.getState().open(link.url);
      return;
    }
    openScreen("settings", BACKUP_SCREEN, {});
    setTimeout(() => useOpenedBackupFileStore.getState().open(link.url), 0);
  });
}

/**
 * 앱을 연 주소(딥링크 `seedbook://<앱 경로>`·백업 파일 `.seedbook`, `lib/app-link.ts`)를 연다. 주소는 앱 시작 때부터
 * 받아 두고(`startAppLinks`), 이 컴포넌트가 그려진 뒤(로그인·가입 단계를 마친 뒤, `AuthGate`) 앱 잠금이 풀려
 * 있을 때만 연다 — 로그인 화면·잠금 화면에서 온 주소는 그 뒤에 연다. 브라우저에서는 받을 주소가 없다.
 */
export function AppLinkRunner() {
  useEffect(() => {
    const follow = (covered: boolean) => {
      if (covered) appLinkGate.close();
      else appLinkGate.open(openAppLink);
    };
    follow(useAppLockState.getState().covered);
    const unsubscribe = useAppLockState.subscribe((state) => follow(state.covered));
    return () => {
      unsubscribe();
      appLinkGate.close();
    };
  }, []);
  return null;
}
