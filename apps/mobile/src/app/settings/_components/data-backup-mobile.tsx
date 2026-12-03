import { useEffect, useRef, useState } from "react";
import {
  IconDocumentArrowLeftLine,
  IconDocumentPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { useOpenedBackupFileStore } from "@mobile/features/settings/stores/opened-backup-file-store";
import {
  type BackupImport,
  type PreparedImport,
  planBackupImport,
  prepareBackupImport,
} from "@mobile/features/settings/utils/restore-backup";
import { getActiveAccount } from "@mobile/lib/account-storage";
import { flushDeviceStorage, reloadApp } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { readOpenedFile, saveBackupFile } from "@mobile/lib/native/backup-file-io";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { getRecordLayer } from "@mobile/lib/sync/record-sync";
import { buildRecordBackup } from "@mobile/lib/sync/v2/backup";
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
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import {
  BACKUP_FILE_EXTENSION,
  BACKUP_FILE_MIME,
  type BackupFileError,
  backupFileName,
  decodeBackupFile,
  encodeBackupFile,
  readBackupFileHeader,
} from "@seedbook/domain/backup-file";
import { backupAccountTag } from "@seedbook/domain/backup-ids";
import { m } from "@seedbook/domain/copy";
import { BackupExportSheet, BackupUnlockSheet } from "./backup-sheets";

/** 데이터 가져오기의 확인과 결과 안내. */
type DataDialog =
  | { kind: "closed" }
  | { kind: "confirm-restore"; plan: BackupImport }
  | { kind: "message"; title: string; description: string; reloadOnClose?: boolean };

/** 잠긴 파일의 비밀번호를 묻는 중. */
type Unlock = { bytes: Uint8Array; wrong: boolean } | null;

/** `.seedbook` 을 열지 못한 이유 → 안내. */
function fileErrorMessage(reason: BackupFileError): string {
  switch (reason) {
    case "not_backup_file":
      return m.settings_backup_not_seedbook_file();
    case "unsupported":
      return m.settings_backup_unsupported();
    default:
      return m.settings_backup_corrupt();
  }
}

/** 가져오기를 시작하지 못한 이유 → 안내. */
function prepareErrorMessage(reason: Extract<PreparedImport, { ok: false }>["reason"]): string {
  switch (reason) {
    case "too_new":
      return m.settings_backup_too_new();
    case "cloud_mode":
      return m.settings_backup_import_cloud_blocked();
    default:
      return m.settings_backup_not_seedbook_file();
  }
}

/**
 * 설정 → 백업. 내보내기(선택 비밀번호 잠금 → 네이티브 앱은 공유 시트, 브라우저는 내려받기)·가져오기(`.seedbook`
 * 만, 잠긴 파일은 비밀번호). 다른 앱에서 `.seedbook` 을 눌러 앱이 열리면 이 화면이 그 파일로 가져오기를 시작한다
 * (`AppLinkRunner`).
 *
 * cloud 모드에서는 가져오기를 막는다 — 덮어쓴 데이터가 서버·다른 기기와 섞여 꼬일 수 있다 (`prepareBackupImport` 도
 * 막는다). 저장 모드는 바뀌면 앱을 새로 불러오므로 (`useStorageModeSwitch`) 화면을 열 때 한 번 읽는다.
 */
export function DataBackupMobile({ takesOpenedFile = true }: { takesOpenedFile?: boolean }) {
  useCopyVersion();
  const [dataDialog, setDataDialog] = useState<DataDialog>({ kind: "closed" });
  const [exportOpen, setExportOpen] = useState(false);
  const [unlock, setUnlock] = useState<Unlock>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importBlocked] = useState(() => getStorageMode() === "cloud");

  const investments = useInvestmentStore((s) => s.investments);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const rebalancingSessions = useRebalancingStore((s) => s.sessions);

  const showError = (description: string) =>
    setDataDialog({ kind: "message", title: m.settings_backup_load_failed_title(), description });

  const askFileRestore = async (raw: unknown) => {
    try {
      const userId = getActiveAccount();
      if (!userId) throw new Error("no active account");
      const prepared = await prepareBackupImport(raw, {
        userId,
        current: await getRecordLayer().loadRecords(),
        storageMode: getStorageMode(),
      });
      if (!prepared.ok) {
        showError(prepareErrorMessage(prepared.reason));
        return;
      }
      setDataDialog({ kind: "confirm-restore", plan: prepared.plan });
    } catch (error) {
      console.error(error);
      showError(m.settings_backup_check_failed());
    }
  };

  /** 연 파일을 풀어(잠겼으면 비밀번호로) 가져오기 확인까지. */
  const openBytes = async (bytes: Uint8Array, password: string | null) => {
    const decoded = await decodeBackupFile(bytes, password);
    if (!decoded.ok && decoded.reason === "wrong_password") {
      setUnlock({ bytes, wrong: true });
      return;
    }
    setUnlock(null);
    if (!decoded.ok) {
      showError(fileErrorMessage(decoded.reason));
      return;
    }
    await askFileRestore(decoded.content);
  };

  const importBytes = async (bytes: Uint8Array) => {
    const read = readBackupFileHeader(bytes);
    if (!read.ok) {
      showError(fileErrorMessage(read.reason));
      return;
    }
    if (read.header.encryption) {
      setUnlock({ bytes, wrong: false });
      return;
    }
    await openBytes(bytes, null);
  };

  const readFailed = (error: unknown) => {
    console.error(error);
    showError(m.settings_backup_read_failed());
  };

  // 다른 앱에서 백업 파일을 눌러 앱이 열렸으면 그 파일로 (`AppLinkRunner`). 스택에 이 화면이 둘 있으면
  // (이 화면을 보던 중에 파일로 열림) 맨 위 화면만 받는다 — 아래 화면은 곧 닫힌다.
  const openedUrl = useOpenedBackupFileStore((s) => (takesOpenedFile ? s.url : null));
  // biome-ignore lint/correctness/useExhaustiveDependencies: 새로 연 파일 주소에만 반응한다 (흐름 함수는 매번 새로 만든다).
  useEffect(() => {
    if (!openedUrl) return;
    const url = useOpenedBackupFileStore.getState().take();
    if (!url) return;
    setExportOpen(false);
    if (getStorageMode() === "cloud") {
      showError(m.settings_backup_import_cloud_blocked());
      return;
    }
    readOpenedFile(url).then(importBytes, readFailed);
  }, [openedUrl]);

  const exportData = async (password: string | null) => {
    const userId = getActiveAccount();
    if (!userId) return;
    try {
      const backup = buildRecordBackup(
        await getRecordLayer().loadRecords(),
        await backupAccountTag(userId)
      );
      const bytes = await encodeBackupFile(backup, { password });
      const result = await saveBackupFile(bytes, backupFileName());
      if (result !== "cancelled") setExportOpen(false);
    } catch (error) {
      console.error(error);
      setExportOpen(false);
      setDataDialog({
        kind: "message",
        title: m.settings_backup_export_failed_title(),
        description: m.settings_backup_export_failed(),
      });
    }
  };

  const importFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 골라도 change 가 오도록 비운다.
    event.target.value = "";
    if (!file) return;
    file.arrayBuffer().then((buffer) => importBytes(new Uint8Array(buffer)), readFailed);
  };

  const confirmRestore = async (plan: BackupImport) => {
    try {
      await getRecordLayer().commit((current) => planBackupImport(plan, current));
    } catch (error) {
      console.error(error);
      showError(m.settings_backup_save_failed());
      return;
    }
    setDataDialog({
      kind: "message",
      title: m.settings_backup_restored_title(),
      description: m.settings_backup_restored_description(),
      reloadOnClose: true,
    });
  };

  const closeDataDialog = async () => {
    if (dataDialog.kind === "message" && dataDialog.reloadOnClose) {
      if (!(await flushDeviceStorage())) {
        showError(m.settings_backup_device_save_failed());
        return;
      }
      await reloadApp();
      return;
    }
    setDataDialog({ kind: "closed" });
  };

  return (
    <div className="pt-x2 pb-x6">
      <List>
        <ListButtonItem
          prefix={<Icon svg={<IconDocumentArrowLeftLine />} />}
          title={m.settings_backup_export_title()}
          detail={m.settings_backup_export_detail({
            accounts: investments.length,
            portfolios: portfolios.length,
            rebalancings: rebalancingSessions.length,
          })}
          onClick={() => setExportOpen(true)}
        />
        <ListButtonItem
          prefix={<Icon svg={<IconDocumentPlusLine />} />}
          title={m.settings_backup_import_title()}
          detail={
            importBlocked
              ? m.settings_backup_import_cloud_detail()
              : m.settings_backup_import_detail()
          }
          disabled={importBlocked}
          onClick={() => fileInputRef.current?.click()}
        />
      </List>
      {/* seed-ignore: 숨긴 파일 선택 창 — "가져오기" 행(ListButtonItem)이 연다 */}
      <input
        ref={fileInputRef}
        type="file"
        accept={`${BACKUP_FILE_EXTENSION},${BACKUP_FILE_MIME}`}
        onChange={importFile}
        className="hidden"
        aria-hidden
        tabIndex={-1}
      />

      <BackupExportSheet open={exportOpen} onOpenChange={setExportOpen} onExport={exportData} />
      <BackupUnlockSheet
        open={unlock !== null}
        wrong={unlock?.wrong ?? false}
        onCancel={() => setUnlock(null)}
        onUnlock={async (password) => {
          if (unlock) await openBytes(unlock.bytes, password);
        }}
      />

      <AlertDialogRoot
        open={dataDialog.kind !== "closed"}
        onOpenChange={(open) => {
          if (!open) closeDataDialog();
        }}
      >
        <AlertDialogContent>
          {dataDialog.kind === "confirm-restore" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{m.settings_backup_confirm_title()}</AlertDialogTitle>
                <AlertDialogDescription>
                  {m.settings_backup_confirm_description()}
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
                    onClick={() => confirmRestore(dataDialog.plan)}
                  >
                    {m.settings_backup_overwrite()}
                  </ActionButton>
                </div>
              </AlertDialogFooter>
            </>
          )}
          {dataDialog.kind === "message" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{dataDialog.title}</AlertDialogTitle>
                <AlertDialogDescription>{dataDialog.description}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <ActionButton
                  variant="neutralSolid"
                  size="large"
                  flexGrow
                  onClick={closeDataDialog}
                >
                  {m.common_confirm()}
                </ActionButton>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialogRoot>
    </div>
  );
}
