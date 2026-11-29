"use client";

import { useState } from "react";
import { IconCheckmarkLine, IconXmarkLine } from "@karrotmarket/react-monochrome-icon";
import { reloadApp } from "@mobile/lib/device-storage";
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

/** 장점(✓)·단점(✕) 한 줄. */
interface StoragePoint {
  good: boolean;
  text: string;
}

/**
 * 두 방식의 장단점 — 같은 순서(서버 · 다른 기기 · 기기 이동 · 알림)로 두어 줄마다 비교해 고르게 한다 (사용자 결정
 * 2026-11-29). 알림은 클라우드 저장일 때 앱에서만 온다 (`features/notifications`).
 */
const OPTIONS: ReadonlyArray<{ mode: StorageMode; title: string; points: StoragePoint[] }> = [
  {
    mode: "local",
    title: "이 기기에만 저장",
    points: [
      { good: true, text: "자산 정보가 이 기기 밖으로 나가지 않아요" },
      { good: false, text: "내 다른 기기에서는 볼 수 없어요" },
      { good: false, text: "기기를 이동하면 직접 자산 파일을 옮겨야 해요" },
      { good: false, text: "앱 알림을 받을 수 없어요" },
    ],
  },
  {
    mode: "cloud",
    title: "클라우드에 저장",
    points: [
      { good: false, text: "자산 정보가 Seedbook 서버에 저장돼요" },
      { good: true, text: "내 다른 기기에서도 볼 수 있어요" },
      { good: true, text: "기기를 바꾸거나 앱을 지워도 남아요" },
      { good: true, text: "앱 알림을 받을 수 있어요" },
    ],
  },
];

function StoragePoints({ points }: { points: StoragePoint[] }) {
  return (
    <ul className="flex flex-col gap-x1 pt-x1">
      {points.map(({ good, text }) => (
        <li key={text} className="flex items-start gap-x1_5">
          <span
            aria-hidden
            className={`mt-[3px] shrink-0 ${good ? "text-fg-positive" : "text-fg-neutral-subtle"}`}
          >
            {good ? (
              <IconCheckmarkLine width={14} height={14} />
            ) : (
              <IconXmarkLine width={14} height={14} />
            )}
          </span>
          <span className="sr-only">{good ? "장점" : "단점"}</span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

const SWITCH_NOTICE: Record<StorageMode, string> = {
  cloud:
    "이 기기의 데이터를 클라우드에 올려 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용으로 맞춰요.",
  local:
    "클라우드 데이터를 이 기기로 받아 합쳐요. 지워지는 항목은 없고, 같은 항목은 이 기기의 내용을 유지해요. 다른 기기도 각자 저장해요.",
};

interface StorageChoiceScreenProps {
  /** 지금 쓰는 방식. 새 사용자는 null — 아무것도 미리 고르지 않는다. */
  current: StorageMode | null;
  /** 저장 방식이 그대로라 바로 앱을 열면 된다. */
  onDone: () => void;
}

/** 저장 방식 선택 화면. 계정마다 한 번, 약관 동의 다음에 보여 준다. */
export function StorageChoiceScreen({ current, onDone }: StorageChoiceScreenProps) {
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
            {current === null ? "어디에 저장할까요?" : "저장 방식을 확인해 주세요"}
          </h1>
          {current === null ? (
            <>
              {/* 로그인은 카카오·Apple 회원번호만 받는다 — 이름·이메일·사진은 저장하지 않는다 (`apps/web/lib/auth-privacy.ts`). */}
              <p className="t5-regular text-fg-neutral-muted break-keep">
                Seedbook은 이름·이메일 같은 신상 정보를 저장하지 않아요. 민감한 자산 정보도 이
                기기에만 둘 수 있어요.
              </p>
              <p className="t5-regular text-fg-neutral-muted break-keep">
                나중에 설정에서 바꿀 수 있어요.
              </p>
            </>
          ) : (
            <p className="t5-regular text-fg-neutral-muted break-keep">
              지금 방식을 그대로 쓰거나 바꿀 수 있어요. 나중에 설정에서도 바꿀 수 있어요.
            </p>
          )}
        </div>

        <RadioSelectBoxRoot
          aria-label="저장 방식"
          value={selected ?? ""}
          disabled={pending}
          onValueChange={(value) => setSelected(value as StorageMode)}
        >
          {OPTIONS.map(({ mode, title, points }) => (
            <RadioSelectBoxItem
              key={mode}
              value={mode}
              label={
                <span className="flex items-center gap-x2">
                  {title}
                  {mode === current && (
                    <Badge tone="neutral" variant="weak">
                      지금 방식
                    </Badge>
                  )}
                </span>
              }
              description={<StoragePoints points={points} />}
              suffix={<RadioSelectBoxRadiomark />}
            />
          ))}
        </RadioSelectBoxRoot>

        {switching && <Callout tone="neutral" description={SWITCH_NOTICE[selected]} />}

        <div className="mt-auto flex flex-col gap-x2">
          {failed && (
            <div role="alert" className="pb-x2">
              <Callout
                tone="neutral"
                description="처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."
              />
            </div>
          )}
          <ActionButton
            variant="neutralSolid"
            size="large"
            disabled={selected === null || pending}
            loading={pending}
            onClick={submit}
          >
            시작하기
          </ActionButton>
        </div>
      </div>
    </main>
  );
}
