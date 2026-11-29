"use client";

import { useEffect } from "react";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { getLiveCopy } from "@mobile/lib/live-copy";

/**
 * 지금 문구 (`lib/live-copy.ts`). 기기 저장소가 열리면 저장해 둔 문구를 먼저 쓰고 서버에서 새 문구를 받는다.
 * 다시 앞으로 올 때마다 다시 묻는다 (같으면 서버가 304 로 답한다). 로그인과 상관없이 모든 화면 위에서 돈다.
 */
export function LiveCopyRunner() {
  useEffect(() => {
    let cancelled = false;
    const live = getLiveCopy();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void live.refresh();
    };
    void (async () => {
      await getDeviceStorage().whenReady();
      if (cancelled) return;
      live.restore();
      await live.refresh();
    })();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return null;
}
