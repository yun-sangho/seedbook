import type { SyncStatus } from "@mobile/lib/sync/v2/engine";
import { m } from "@seedbook/domain/copy";
import type { StorageMode } from "@seedbook/domain/storage-mode";

/** 마지막 동기화 성공에서 이만큼 지나면 홈에 알린다 (설계 §5.8 권장 기본값). */
export const SYNC_STALE_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * 홈에 알릴 동기화 문제 (설계 §5.8, cloud 모드만). 잠깐의 실패(네트워크·5xx·서버가 앱보다 옛 버전)는
 * 3일 조건으로만 드러난다. 건수·목록은 보여 주지 않는다.
 */
export type SyncProblem = "update_required" | "quarantine" | "stale";

export function syncProblem(
  status: SyncStatus | null,
  mode: StorageMode,
  now: Date
): SyncProblem | null {
  if (mode !== "cloud" || !status) return null;
  if (status.stoppedReason === "update_required") return "update_required";
  if (status.hasQuarantine) return "quarantine";
  const since = Date.parse(status.lastSuccessAt ?? status.startedAt);
  if (Number.isFinite(since) && now.getTime() - since > SYNC_STALE_MS) return "stale";
  return null;
}

/** 홈 배너 제목. 부를 때마다 읽는다 — 받은 문구로 바뀐다 (`lib/live-copy.ts`). */
export function syncProblemTitle(problem: SyncProblem): string {
  switch (problem) {
    case "stale":
      return m.home_sync_problem_stale();
    case "update_required":
      return m.home_sync_problem_update_required();
    case "quarantine":
      return m.home_sync_problem_quarantine();
  }
}

/** 저장 위치 화면의 멈춘 이유 한 줄. 잠깐의 실패는 적지 않는다. */
export function describeSyncStop(status: SyncStatus | null): string | null {
  switch (status?.stoppedReason) {
    case "update_required":
      return m.settings_storage_stop_update_required();
    case "server_behind":
      return m.settings_storage_stop_server_behind();
    case "unauthenticated":
      return m.settings_storage_stop_unauthenticated();
    default:
      return status?.hasQuarantine ? m.settings_storage_stop_quarantine() : null;
  }
}

/** "11월 28일 13시 5분" (기기 시간대). */
export function formatSyncTime(iso: string): string {
  const date = new Date(iso);
  return m.settings_storage_sync_time({
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  });
}
