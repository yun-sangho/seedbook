"use client";

import { create } from "zustand";

/**
 * 다른 앱(파일 앱·메시지·메일)에서 눌러 연 백업 파일 — 설정 → 백업 화면이 받아 가져오기 흐름을 시작한다
 * (`BackupFileOpenRunner` → `DataBackupMobile`). 화면이 가져가면 비운다.
 */
interface OpenedBackupFileState {
  url: string | null;
  open: (url: string) => void;
  take: () => string | null;
}

export const useOpenedBackupFileStore = create<OpenedBackupFileState>((set, get) => ({
  url: null,
  open: (url) => set({ url }),
  take: () => {
    const { url } = get();
    if (url) set({ url: null });
    return url;
  },
}));
