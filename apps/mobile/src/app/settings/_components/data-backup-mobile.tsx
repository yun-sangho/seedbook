"use client";

import { useRef, useState } from "react";
import {
  IconDocumentArrowLeftLine,
  IconDocumentPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { backupAccountTag } from "@mobile/features/settings/utils/backup-ids";
import { backupFileName } from "@mobile/features/settings/utils/data-backup";
import {
  type BackupImport,
  planBackupImport,
  prepareBackupImport,
} from "@mobile/features/settings/utils/restore-backup";
import { getActiveAccount } from "@mobile/lib/account-storage";
import { flushDeviceStorage, reloadApp } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { fetchCloudItemIds } from "@mobile/lib/storage-migration";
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
import { m } from "@seedbook/domain/copy";

/** 데이터 가져오기의 확인과 결과 안내. */
type DataDialog =
  | { kind: "closed" }
  | { kind: "confirm-restore"; plan: BackupImport }
  | { kind: "message"; title: string; description: string; reloadOnClose?: boolean };

/** 설정 → 백업. 내보내기·가져오기. */
export function DataBackupMobile() {
  useCopyVersion();
  const [dataDialog, setDataDialog] = useState<DataDialog>({ kind: "closed" });
  const fileInputRef = useRef<HTMLInputElement>(null);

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
        fetchOwnIds: fetchCloudItemIds,
      });
      if (!prepared.ok) {
        showError(
          prepared.reason === "too_new"
            ? m.settings_backup_too_new()
            : m.settings_backup_not_backup_file()
        );
        return;
      }
      setDataDialog({ kind: "confirm-restore", plan: prepared.plan });
    } catch (error) {
      console.error(error);
      showError(m.settings_backup_check_failed());
    }
  };

  const exportData = async () => {
    const userId = getActiveAccount();
    if (!userId) return;
    const backup = buildRecordBackup(
      await getRecordLayer().loadRecords(),
      await backupAccountTag(userId)
    );
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // 같은 파일을 다시 골라도 change 가 오도록 비운다.
    event.target.value = "";
    if (!file) return;
    file
      .text()
      .then((text) => askFileRestore(JSON.parse(text)))
      .catch((error: unknown) => {
        console.error(error);
        showError(m.settings_backup_read_failed());
      });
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
          onClick={exportData}
        />
        <ListButtonItem
          prefix={<Icon svg={<IconDocumentPlusLine />} />}
          title={m.settings_backup_import_title()}
          detail={m.settings_backup_import_detail()}
          onClick={() => fileInputRef.current?.click()}
        />
      </List>
      {/* seed-ignore: 숨긴 파일 선택 창 — "가져오기" 행(ListButtonItem)이 연다 */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={importFile}
        className="hidden"
        aria-hidden
        tabIndex={-1}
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
