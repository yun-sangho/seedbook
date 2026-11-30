"use client";

import { type ReactNode, useState } from "react";
import { ProfileFields, useProfileDraft } from "@mobile/components/profile-editor";
import { useSession } from "@mobile/lib/auth-client";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  needsProfileSetup,
  type ProfileUser,
  setupNicknameDefault,
} from "@mobile/lib/seed-identity/profile";
import { randomSignUpAvatar } from "@mobile/lib/seed-identity/seed-avatar";
import { randomNickname } from "@mobile/lib/seed-identity/seed-nickname";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";

/**
 * 아바타 키가 없는 기존 사용자에게 앱 대신 "프로필 동전·닉네임 정하기" 를 한 번 보여 준다 (다음 실행
 * 때). 새 가입자는 `OnboardingGate` 의 첫 가입 흐름에서 닉네임을 정한다. 실명·사진은 받지 않는다
 * (`lib/auth-privacy.ts`).
 */
export function ProfileSetupGate({ children }: { children: ReactNode }) {
  const { data: session } = useSession();
  const user = session?.user as ProfileUser | undefined;
  const [done, setDone] = useState(false);

  if (done || !user || !needsProfileSetup(user)) return <>{children}</>;
  return <ProfileSetupScreen name={user.name} onDone={() => setDone(true)} />;
}

function ProfileSetupScreen({
  name,
  onDone,
}: {
  name: string | null | undefined;
  onDone: () => void;
}) {
  useCopyVersion();
  const [initial] = useState(() => ({
    avatar: randomSignUpAvatar(),
    nickname: setupNicknameDefault(name, randomNickname),
  }));
  const draft = useProfileDraft(initial);

  const start = async () => {
    if (await draft.save()) onDone();
  };

  return (
    <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col overflow-y-auto px-x6 pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-x8 pt-x16">
        <div className="flex flex-col gap-x2">
          <h1 className="t8-bold break-keep">{m.common_profile_setup_title()}</h1>
          <p className="t5-regular text-fg-neutral-muted break-keep">
            {m.common_profile_setup_description()}
          </p>
        </div>
        <ProfileFields draft={draft} rerollNickname avatarSize={120} />
        <div className="mt-auto flex flex-col">
          <ActionButton
            variant="neutralSolid"
            size="large"
            loading={draft.saving}
            disabled={draft.saving}
            onClick={start}
          >
            {m.common_start()}
          </ActionButton>
        </div>
      </div>
    </main>
  );
}
