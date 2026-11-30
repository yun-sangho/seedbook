"use client";

import { useState } from "react";
import { reloadApp } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { notificationsSupported } from "@mobile/lib/native/dev-notifications";
import { applyStorageChoice } from "@mobile/lib/storage-choice";
import type { StorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Callout } from "@mobile/seed-design/ui/callout";
import {
  RadioSelectBoxItem,
  RadioSelectBoxRadiomark,
  RadioSelectBoxRoot,
} from "@mobile/seed-design/ui/select-box";
import { m } from "@seedbook/domain/copy";

/**
 * 두 방식의 특징 — 앞 세 줄은 같은 순서(서버 · 다른 기기 · 기기 이동)로 두어 줄마다 비교해 고르게 한다 (사용자 결정
 * 2026-11-29). 장점·단점 표식(✓·✗)은 달지 않는다 — 어느 쪽도 잘못 고른 것처럼 보이지 않게 (사용자 결정
 * 2026-11-30). 클라우드에서만 되는 것(서버가 쌓는 계좌 기록, 알림)은 그 뒤에 더한다 — 알림은 받을 수 있는 곳에서만.
 */
function storageOptions(withNotifications: boolean): ReadonlyArray<{
  mode: StorageMode;
  title: string;
  points: string[];
}> {
  return [
    {
      mode: "local",
      title: m.common_storage_choice_local_title(),
      points: [
        m.common_storage_choice_local_private(),
        m.common_storage_choice_local_other_devices(),
        m.common_storage_choice_local_moving(),
      ],
    },
    {
      mode: "cloud",
      title: m.common_storage_choice_cloud_title(),
      points: [
        m.common_storage_choice_cloud_server(),
        m.common_storage_choice_cloud_other_devices(),
        m.common_storage_choice_cloud_moving(),
        m.common_storage_choice_cloud_daily_record(),
        ...(withNotifications ? [m.common_storage_choice_cloud_notifications()] : []),
      ],
    },
  ];
}

function StoragePoints({ points }: { points: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-x1 pt-x1 pl-x4 break-keep">
      {points.map((text) => (
        <li key={text}>{text}</li>
      ))}
    </ul>
  );
}

function switchNotice(mode: StorageMode): string {
  return mode === "cloud" ? m.common_storage_choice_to_cloud() : m.common_storage_choice_to_local();
}

interface StorageChoiceScreenProps {
  /** 지금 쓰는 방식. 새 사용자는 null — 아무것도 미리 고르지 않는다. */
  current: StorageMode | null;
  /** 저장 방식이 그대로라 바로 앱을 열면 된다. */
  onDone: () => void;
}

/** 저장 방식 선택 화면. 계정마다 한 번, 약관 동의 다음에 보여 준다. */
export function StorageChoiceScreen({ current, onDone }: StorageChoiceScreenProps) {
  useCopyVersion();
  const [selected, setSelected] = useState<StorageMode | null>(current);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const apply = async (mode: StorageMode) => {
    setPending(true);
    setFailed(false);
    const result = await applyStorageChoice(current, mode);
    if (result === "open") onDone();
    else if (result === "reload") await reloadApp();
    else {
      setPending(false);
      setFailed(true);
    }
  };

  const submit = () => {
    if (selected !== null) void apply(selected);
  };

  const switching = current !== null && selected !== null && selected !== current;

  return (
    <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col overflow-y-auto px-x6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-x8 pt-x16">
        <div className="flex flex-col gap-x2">
          <h1 className="t8-bold break-keep">
            {current === null
              ? m.common_storage_choice_title_new()
              : m.common_storage_choice_title_existing()}
          </h1>
          {current === null ? (
            <p className="t5-regular text-fg-neutral-muted break-keep">
              {m.common_storage_choice_description_new()}
            </p>
          ) : (
            <p className="t5-regular text-fg-neutral-muted break-keep">
              {m.common_storage_choice_description_existing()}
            </p>
          )}
        </div>

        <RadioSelectBoxRoot
          aria-label={m.common_storage_choice_label()}
          value={selected ?? ""}
          disabled={pending}
          onValueChange={(value) => setSelected(value as StorageMode)}
        >
          {storageOptions(notificationsSupported(window.navigator.userAgent)).map(
            ({ mode, title, points }) => (
              <RadioSelectBoxItem
                key={mode}
                value={mode}
                label={
                  <span className="flex items-center gap-x2">
                    {title}
                    {mode === current && (
                      <Badge tone="neutral" variant="weak">
                        {m.common_storage_choice_current()}
                      </Badge>
                    )}
                  </span>
                }
                description={<StoragePoints points={points} />}
                suffix={<RadioSelectBoxRadiomark />}
              />
            )
          )}
        </RadioSelectBoxRoot>

        {switching && <Callout tone="neutral" description={switchNotice(selected)} />}

        <div className="mt-auto flex flex-col gap-x2">
          {failed && (
            <div role="alert" className="pb-x2">
              <Callout tone="neutral" description={m.error_action_failed()} />
            </div>
          )}
          <ActionButton
            variant="neutralSolid"
            size="large"
            disabled={selected === null || pending}
            loading={pending}
            onClick={submit}
          >
            {m.common_start()}
          </ActionButton>
        </div>
      </div>
    </main>
  );
}
