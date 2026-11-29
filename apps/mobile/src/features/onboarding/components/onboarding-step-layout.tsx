"use client";

import type { ReactNode } from "react";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";

interface OnboardingStepLayoutProps {
  /** 제목 위에 꽉 차게 그리는 그림 (프로필 미리보기 등). */
  hero?: ReactNode;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  primary: { label: string; onClick: () => void; disabled?: boolean; loading?: boolean };
  /** "나중에 하기". */
  onLater?: () => void;
  laterLabel?: string;
  busy?: boolean;
  error?: string | null;
  /** 버튼 위에 붙는 안내 (비중 합계 등). */
  footerNote?: ReactNode;
}

/** 첫 가입 흐름의 한 단계 화면: (그림), 제목, 스크롤 내용, 아래 고정 버튼. 두 화면뿐이라 진행 표시는 두지 않는다. */
export function OnboardingStepLayout({
  hero,
  title,
  description,
  children,
  primary,
  onLater,
  laterLabel = "나중에 하기",
  busy = false,
  error,
  footerNote,
}: OnboardingStepLayoutProps) {
  return (
    <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col pt-[env(safe-area-inset-top)]">
      <div className="flex-1 overflow-y-auto px-x6">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-x6 pt-x16 pb-x6">
          {hero}
          <div className="flex flex-col gap-x2">
            <h1 className="t8-bold break-keep">{title}</h1>
            {description && (
              <div className="t5-regular text-fg-neutral-muted break-keep">{description}</div>
            )}
          </div>
          {children}
        </div>
      </div>

      <div className="shrink-0 px-x6 pt-x3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-x2">
          {error && (
            <div role="alert" className="pb-x1">
              <Callout tone="critical" description={error} />
            </div>
          )}
          {footerNote}
          <ActionButton
            variant="neutralSolid"
            size="large"
            disabled={primary.disabled || busy}
            loading={primary.loading}
            onClick={primary.onClick}
          >
            {primary.label}
          </ActionButton>
          {onLater && (
            <ActionButton variant="ghost" size="medium" disabled={busy} onClick={onLater}>
              {laterLabel}
            </ActionButton>
          )}
        </div>
      </div>
    </main>
  );
}
