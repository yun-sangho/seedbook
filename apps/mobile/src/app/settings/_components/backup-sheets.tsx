"use client";

import { useState } from "react";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { m } from "@seedbook/domain/copy";

/** 잠금 비밀번호의 가장 짧은 길이. */
export const MIN_BACKUP_PASSWORD_LENGTH = 6;

/**
 * 내보내기 시트. "비밀번호로 잠그기" 를 켜면 비밀번호를 두 번 받고, 잊으면 열 수 없다는 안내를 보인다.
 * 비밀번호는 `onExport` 에만 넘기고 어디에도 남기지 않는다 (시트를 닫으면 지운다).
 */
export function BackupExportSheet({
  open,
  onOpenChange,
  onExport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (password: string | null) => Promise<void>;
}) {
  useCopyVersion();
  const [lock, setLock] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const tooShort = password.length < MIN_BACKUP_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;
  const ready = !lock || (!tooShort && confirm === password);

  const reset = () => {
    setLock(false);
    setPassword("");
    setConfirm("");
  };
  const changeOpen = (next: boolean) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };
  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await onExport(lock ? password : null);
    } finally {
      setBusy(false);
      reset();
    }
  };

  return (
    <BottomSheetRoot open={open} onOpenChange={changeOpen}>
      <BottomSheetContent
        title={m.settings_backup_export_sheet_title()}
        description={m.settings_backup_export_sheet_description()}
        showHandle
      >
        <BottomSheetBody>
          <div className="flex flex-col gap-x4">
            <List>
              <ListSwitchItem
                suffix={<Switchmark />}
                title={m.settings_backup_lock_title()}
                detail={m.settings_backup_lock_detail()}
                checked={lock}
                onCheckedChange={setLock}
              />
            </List>
            {lock && (
              <>
                <TextField
                  label={m.settings_backup_password_label()}
                  value={password}
                  onValueChange={({ value }) => setPassword(value)}
                  description={m.settings_backup_password_description({
                    min: MIN_BACKUP_PASSWORD_LENGTH,
                  })}
                >
                  <TextFieldInput type="password" autoComplete="new-password" />
                </TextField>
                <TextField
                  label={m.settings_backup_password_confirm_label()}
                  value={confirm}
                  onValueChange={({ value }) => setConfirm(value)}
                  invalid={mismatch}
                  errorMessage={mismatch ? m.settings_backup_password_mismatch() : undefined}
                >
                  <TextFieldInput type="password" autoComplete="new-password" />
                </TextField>
                <Callout tone="warning" description={m.settings_backup_password_forget_warning()} />
              </>
            )}
          </div>
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton
            size="large"
            className="w-full"
            disabled={!ready}
            loading={busy}
            onClick={submit}
          >
            {m.settings_backup_export_submit()}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/** 잠긴 백업 파일을 열 때 비밀번호를 묻는 시트. 틀리면 `wrong` 으로 다시 묻는다. */
export function BackupUnlockSheet({
  open,
  wrong,
  onCancel,
  onUnlock,
}: {
  open: boolean;
  wrong: boolean;
  onCancel: () => void;
  onUnlock: (password: string) => Promise<void>;
}) {
  useCopyVersion();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!password || busy) return;
    setBusy(true);
    try {
      await onUnlock(password);
    } finally {
      setBusy(false);
      setPassword("");
    }
  };

  return (
    <BottomSheetRoot
      open={open}
      onOpenChange={(next) => {
        if (next || busy) return;
        setPassword("");
        onCancel();
      }}
    >
      <BottomSheetContent
        title={m.settings_backup_unlock_title()}
        description={m.settings_backup_unlock_description()}
        showHandle
      >
        <BottomSheetBody>
          <TextField
            label={m.settings_backup_password_label()}
            value={password}
            onValueChange={({ value }) => setPassword(value)}
            invalid={wrong}
            errorMessage={wrong ? m.settings_backup_wrong_password() : undefined}
          >
            <TextFieldInput
              type="password"
              autoComplete="current-password"
              onKeyDown={(event) => {
                if (event.key === "Enter") void submit();
              }}
            />
          </TextField>
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton
            size="large"
            className="w-full"
            disabled={!password}
            loading={busy}
            onClick={submit}
          >
            {m.settings_backup_unlock_submit()}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}
