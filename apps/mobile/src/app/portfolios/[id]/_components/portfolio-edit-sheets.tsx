"use client";

import { useState } from "react";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { sanitizePercentDraft } from "@mobile/components/mobile/input-format";
import { DRIFT_MODES, driftModeLabel } from "@mobile/features/portfolio/types/constants";
import type { DriftMode, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { parseNumericString } from "@mobile/utils/number-format";
import { Box } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { DriftRuleExample } from "./portfolio-drift-card";

/*
 * 편집 시트들은 열릴 때마다 현재 값으로 폼을 초기화해야 한다.
 * 호출측이 `key` 로 리마운트시키는 방식을 쓴다 (계좌 상세 시트와 동일).
 */

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * 이격률 계산 방식과 경고 임계 (%) 를 고치는 시트. `notify` 가 있으면(알림을 받을 수 있는 cloud 모드) 이
 * 포트폴리오의 비중 이탈 알림을 켜고 끄는 스위치도 둔다 (설정 → 알림 → 포트폴리오별과 같은 값).
 */
export function EditDriftThresholdSheet({
  open,
  onOpenChange,
  mode,
  value,
  exampleTarget,
  notify,
  onSave,
}: SheetProps & {
  mode: DriftMode;
  value: number;
  /** 예시 범위에 쓸 목표 비중 (%). */
  exampleTarget: number;
  /** 이 포트폴리오의 비중 이탈 알림을 받는지. null 이면 스위치를 두지 않는다. */
  notify: boolean | null;
  onSave: (mode: DriftMode, value: number, notify: boolean | null) => void;
}) {
  useCopyVersion();
  const [modeDraft, setModeDraft] = useState(mode);
  const [notifyDraft, setNotifyDraft] = useState(notify);
  const [draft, setDraft] = useState(String(value));
  const parsed = parseNumericString(draft);
  const parsedDraft = Number.isFinite(parsed) ? parsed : 0;
  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={m.portfolios_drift_sheet_title()} showHandle>
        {/* 키보드가 올라오면 시트가 키보드 위 공간에 들어가야 한다 (iOS 는 하단 안전 영역도 남는다).
            라벨 없이 간격을 줄여 한 화면에 들어가게 한다 — 무엇을 입력하는지는 제목과 예시가 말해 준다. */}
        <BottomSheetBody>
          <div className="pb-x3">
            <SegmentedControl
              aria-label={m.portfolios_drift_sheet_mode_label()}
              value={modeDraft}
              onValueChange={(next) => setModeDraft(next as DriftMode)}
            >
              {DRIFT_MODES.map((mode) => (
                <SegmentedControlItem key={mode} value={mode}>
                  {driftModeLabel(mode)}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
          </div>
          {/* 방식과 임계값을 바꿀 때마다 실제 범위가 어떻게 되는지 입력 전에 바로 보여준다. */}
          <Box bg="bg.neutralWeak" borderRadius="r3" mb="x3" px="x4" py="x3" aria-live="polite">
            <DriftRuleExample
              rule={{ driftMode: modeDraft, driftThresholdPercent: parsedDraft }}
              targetPercent={exampleTarget}
              highlight
              className="t5-bold"
            />
          </Box>
          <TextField
            value={draft}
            onValueChange={({ value: next }) => setDraft(sanitizePercentDraft(next))}
            suffix={modeDraft === "absolute" ? "%p" : "%"}
          >
            <TextFieldInput
              aria-label={m.portfolios_drift_sheet_threshold_label()}
              inputMode="decimal"
              autoFocus
            />
          </TextField>
          {notifyDraft !== null && (
            // 목록 행의 좌우 여백만큼 당겨 시트 제목·입력칸과 스위치 행 글자를 같은 선에 맞춘다 (SEED bleed —
            // Tailwind 의 `-mx-x4` 는 SEED 테마에 음수 여백 유틸리티가 없어 CSS 가 나오지 않는다).
            <Box bleedX="x4" pt="x2">
              <List>
                <ListSwitchItem
                  suffix={<Switchmark />}
                  title={m.portfolios_drift_sheet_notify()}
                  checked={notifyDraft}
                  onCheckedChange={setNotifyDraft}
                />
              </List>
            </Box>
          )}
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton
            size="large"
            className="w-full"
            onClick={() => {
              onSave(modeDraft, parsedDraft, notifyDraft);
              onOpenChange(false);
            }}
          >
            {m.portfolios_drift_sheet_save()}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/** 포트폴리오 이름 / 삭제. (화면에서는 색 대신 식물 아바타로 구분해 색상은 고르지 않는다.) */
export function PortfolioSettingsSheet({
  open,
  onOpenChange,
  portfolio,
  onRename,
  onDelete,
}: SheetProps & {
  portfolio: PortfolioItem;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  useCopyVersion();
  const [name, setName] = useState(portfolio.name);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent title={m.portfolios_settings_title()} showHandle>
          <BottomSheetBody>
            <div className="flex flex-col gap-x5">
              <TextField
                label={m.portfolios_settings_name_label()}
                value={name}
                onValueChange={({ value }) => setName(value)}
              >
                <TextFieldInput placeholder={m.portfolios_settings_name_placeholder()} />
              </TextField>
            </div>
          </BottomSheetBody>
          <BottomSheetFooter>
            <div className="flex w-full gap-x2">
              <ActionButton variant="neutralWeak" size="large" onClick={() => setConfirmOpen(true)}>
                {m.portfolios_settings_delete()}
              </ActionButton>
              <ActionButton
                size="large"
                flexGrow
                onClick={() => {
                  onRename(name);
                  onOpenChange(false);
                }}
              >
                {m.portfolios_settings_save()}
              </ActionButton>
            </div>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheetRoot>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={m.portfolios_settings_delete_confirm_title({ name: portfolio.name })}
        description={m.portfolios_settings_delete_confirm_description()}
        onConfirm={() => {
          onDelete();
          onOpenChange(false);
        }}
      />
    </>
  );
}
