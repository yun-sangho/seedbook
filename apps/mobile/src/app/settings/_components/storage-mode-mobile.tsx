"use client";

import { useEffect } from "react";
import { IconCheckmarkLine } from "@karrotmarket/react-monochrome-icon";
import {
  describeSwitchProgress,
  type SwitchDirection,
  useStorageModeSwitch,
} from "@mobile/features/settings/hooks/use-storage-mode-switch";
import { useSyncStatusStore } from "@mobile/features/settings/stores/sync-status-store";
import { separateStorageNotice } from "@mobile/features/settings/utils/storage-notice";
import { describeSyncStop, formatSyncTime } from "@mobile/features/settings/utils/sync-problem";
import { usePwaInstallState } from "@mobile/hooks/use-pwa-install";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getRecordLayer, getSyncEngine } from "@mobile/lib/sync/record-sync";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

const SWITCH_COPY: Record<
  SwitchDirection,
  { title: () => string; description: () => string; confirm: () => string; moving: () => string }
> = {
  "to-cloud": {
    title: m.settings_storage_to_cloud_title,
    description: m.settings_storage_to_cloud_description,
    confirm: m.settings_storage_to_cloud_confirm,
    moving: m.settings_storage_moving_to_cloud,
  },
  "to-local": {
    title: m.settings_storage_to_local_title,
    description: m.settings_storage_to_local_description,
    confirm: m.settings_storage_to_local_confirm,
    moving: m.settings_storage_moving_to_local,
  },
};

/**
 * 설정 → 저장 위치. 이 기기 / 클라우드를 고르면 확인 뒤 양쪽 데이터를 합치고 새로 불러온다.
 * 이 기기에만 저장 중이면 Safari·홈 화면 앱(또는 앱·브라우저)의 데이터가 따로라는 것도 알린다.
 */
export function StorageModeMobile() {
  useCopyVersion();
  const storage = useStorageModeSwitch();
  const { isIOS, isNativeApp } = usePwaInstallState();
  const notice = separateStorageNotice({ isIOS, isNativeApp, storageMode: storage.mode });
  const switching = storage.state.kind === "progress";

  return (
    <div className="pb-x6">
      {notice && (
        <div className="px-x4 pt-x4">
          <Callout
            tone="informative"
            description={m.settings_storage_separate_notice({ notice })}
          />
        </div>
      )}
      <List>
        <ListButtonItem
          title={m.settings_storage_local_title()}
          detail={m.settings_storage_local_detail()}
          suffix={storage.mode === "local" ? <Icon svg={<IconCheckmarkLine />} /> : undefined}
          aria-pressed={storage.mode === "local"}
          disabled={switching}
          onClick={() => storage.request("local")}
        />
        <ListButtonItem
          title={m.settings_storage_cloud_title()}
          detail={m.settings_storage_cloud_detail()}
          suffix={storage.mode === "cloud" ? <Icon svg={<IconCheckmarkLine />} /> : undefined}
          aria-pressed={storage.mode === "cloud"}
          disabled={switching}
          onClick={() => storage.request("cloud")}
        />
      </List>
      {storage.mode === "cloud" && <CloudSyncState />}
      <StorageSwitchDialog state={storage.state} onCancel={storage.cancel} onRun={storage.run} />
    </div>
  );
}

/**
 * 클라우드 항목 아래 마지막 동기화 시각과 멈춘 이유 한 줄 (설계 §5.8). 이 화면을 보고 나가면 홈의
 * 격리 표시를 끈다.
 */
function CloudSyncState() {
  const status = useSyncStatusStore((s) => s.sync);
  useEffect(() => {
    getSyncEngine().emitStatus();
    return () => getRecordLayer().markQuarantineSeen();
  }, []);
  if (!status) return null;
  const stop = describeSyncStop(status);
  return (
    <div className="px-x4 pt-x2 t3-regular text-fg-neutral-muted">
      <p>
        {status.lastSuccessAt
          ? m.settings_storage_last_sync({ time: formatSyncTime(status.lastSuccessAt) })
          : m.settings_storage_last_sync_none()}
      </p>
      {stop && <p className="text-fg-critical">{stop}</p>}
    </div>
  );
}

function StorageSwitchDialog({
  state,
  onCancel,
  onRun,
}: {
  state: ReturnType<typeof useStorageModeSwitch>["state"];
  onCancel: () => void;
  onRun: (direction: SwitchDirection) => void;
}) {
  const busy = state.kind === "progress";

  return (
    <AlertDialogRoot
      open={state.kind !== "idle"}
      onOpenChange={(open) => {
        if (!open && !busy) onCancel();
      }}
    >
      <AlertDialogContent>
        {state.kind === "confirm" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{SWITCH_COPY[state.direction].title()}</AlertDialogTitle>
              <AlertDialogDescription>
                {SWITCH_COPY[state.direction].description()}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <div className="flex w-full gap-x2">
                <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
                  {m.common_cancel()}
                </AlertDialogAction>
                <ActionButton
                  variant="neutralSolid"
                  size="large"
                  flexGrow
                  onClick={() => onRun(state.direction)}
                >
                  {SWITCH_COPY[state.direction].confirm()}
                </ActionButton>
              </div>
            </AlertDialogFooter>
          </>
        )}
        {state.kind === "progress" && (
          <AlertDialogHeader>
            <AlertDialogTitle>{SWITCH_COPY[state.direction].moving()}</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="flex items-center gap-x2">
                <ProgressCircle size="24" tone="neutral" />
                {describeSwitchProgress(state.progress, state.direction)}
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
        )}
        {state.kind === "error" && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{m.settings_storage_switch_failed_title()}</AlertDialogTitle>
              <AlertDialogDescription>{state.message}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <div className="flex w-full gap-x2">
                <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
                  {m.common_close()}
                </AlertDialogAction>
                <ActionButton
                  variant="neutralSolid"
                  size="large"
                  flexGrow
                  onClick={() => onRun(state.direction)}
                >
                  {m.common_retry()}
                </ActionButton>
              </div>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}
