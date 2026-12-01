"use client";

import { useEffect } from "react";
import { openScreen, topScreenName, whenStackReady } from "@mobile/app/_stack/stack-control";
import { onBackupFileOpen } from "@mobile/lib/native/backup-file-io";
import { useOpenedBackupFileStore } from "../stores/opened-backup-file-store";

const BACKUP_SCREEN = "DataBackup";

/**
 * 앱이 백업 파일(`.seedbook`)로 열리면 설정 → 백업 화면을 열고 그 파일로 가져오기를 시작한다 (비밀번호 →
 * 확인 대화상자를 거친다, `DataBackupMobile`). 로그인·가입 단계를 마친 뒤(`AuthGate`)에만 그린다. 앱 잠금 화면이
 * 대화상자 위를 덮으므로 잠금을 푼 뒤에 보인다. 브라우저에서는 아무것도 하지 않는다.
 */
export function BackupFileOpenRunner() {
  useEffect(() => {
    let detach: (() => void) | null = null;
    let cancelled = false;
    void onBackupFileOpen((url) => {
      whenStackReady(() => {
        // 백업 화면을 보고 있었으면 그 화면이 받는다 (다시 쌓으면 닫히는 화면이 받아 사라진다). 아니면 화면을 먼저
        // 쌓고 넘긴다.
        if (topScreenName() === BACKUP_SCREEN) {
          useOpenedBackupFileStore.getState().open(url);
          return;
        }
        openScreen("settings", BACKUP_SCREEN, {});
        setTimeout(() => useOpenedBackupFileStore.getState().open(url), 0);
      });
    }).then((remove) => {
      if (cancelled) remove();
      else detach = remove;
    });
    return () => {
      cancelled = true;
      detach?.();
    };
  }, []);
  return null;
}
