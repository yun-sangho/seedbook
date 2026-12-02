import { useEffect, useState } from "react";
import { IconExclamationmarkCircleLine } from "@karrotmarket/react-monochrome-icon";
import { useSyncStatusStore } from "@mobile/features/settings/stores/sync-status-store";
import { syncProblem, syncProblemTitle } from "@mobile/features/settings/utils/sync-problem";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionablePageBanner } from "@mobile/seed-design/ui/page-banner";
import { m } from "@seedbook/domain/copy";
import type { StorageMode } from "@seedbook/domain/storage-mode";
import { useFlow } from "@stackflow/react";

/**
 * 홈의 동기화 문제 표시 (설계 §5.8). 마지막 성공이 3일 넘음 / 앱 업데이트 필요(426) / 격리 발생일 때만
 * 보이고, 누르면 설정 → 저장 위치로 간다 (SEED Actionable Page Banner).
 */
export function SyncProblemBanner() {
  useCopyVersion();
  const status = useSyncStatusStore((s) => s.sync);
  const [mode, setMode] = useState<StorageMode>("local");
  useEffect(() => setMode(getStorageMode()), []);
  const { push } = useFlow();

  const problem = syncProblem(status, mode, new Date());
  if (!problem) return null;

  return (
    // 버튼에 status 역할을 덮지 않도록 알림 영역은 감싸는 쪽에 둔다.
    <div className="bg-bg-layer-default sticky top-0 z-1" role="status" aria-live="polite">
      <ActionablePageBanner
        variant="weak"
        tone="warning"
        prefixIcon={<IconExclamationmarkCircleLine />}
        title={syncProblemTitle(problem)}
        description={m.home_sync_problem_description()}
        onClick={() => push("StorageMode", {})}
      />
    </div>
  );
}
