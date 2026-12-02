import { useState } from "react";
import { IconArrowClockwiseCircularLine } from "@karrotmarket/react-monochrome-icon";
import { CoinAvatar } from "@mobile/components/coin-avatar";
import { authClient } from "@mobile/lib/auth-client";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { coinOf, signUpAvatarFor } from "@mobile/lib/seed-identity/coin-avatar";
import { randomNickname } from "@mobile/lib/seed-identity/seed-nickname";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { PrefixIcon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import {
  NICKNAME_MAX_LENGTH,
  nicknameError,
  nicknameErrorMessage,
  normalizeNickname,
} from "@seedbook/domain/seed-identity/profile";
import { profileImageKey } from "@seedbook/domain/seed-identity/profile-image";
import type { SeedAvatarVariant } from "@seedbook/domain/seed-identity/seed-avatar";
import { OnboardingStepLayout } from "./onboarding-step-layout";

/**
 * 닉네임과 아바타 키를 저장한다. 아바타 키는 닉네임에서 정하고 (`signUpAvatarFor`), 앱은 그 키에서 프로필
 * 동전을 그린다 (`lib/seed-identity/coin-avatar.ts`).
 * 화면에서 고르지는 않는다 — 프로필 편집의 "다른 모양"으로 바꾼다.
 */
async function saveProfile(nickname: string, avatar: SeedAvatarVariant): Promise<boolean> {
  try {
    const result = await authClient.updateUser({
      name: normalizeNickname(nickname),
      image: profileImageKey({ seed: avatar, plantPortfolioId: null }),
    });
    return !result?.error;
  } catch {
    return false;
  }
}

export function NicknameStep({
  defaultNickname,
  onDone,
}: {
  /** 미리 채울 닉네임 (무작위 또는 이미 정한 이름). */
  defaultNickname: string;
  onDone: () => void;
}) {
  useCopyVersion();
  const [nickname, setNickname] = useState(defaultNickname);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (value: string) => {
    setSaving(true);
    setError(null);
    const ok = await saveProfile(value, signUpAvatarFor(value));
    setSaving(false);
    if (ok) onDone();
    else setError(m.error_save_failed());
  };

  const next = () => {
    const invalid = nicknameError(nickname);
    if (invalid) {
      setFieldError(nicknameErrorMessage(invalid));
      return;
    }
    void save(nickname);
  };

  return (
    <OnboardingStepLayout
      hero={
        <ProfilePreview
          avatar={signUpAvatarFor(nickname.trim() || defaultNickname)}
          name={nickname.trim() || m.common_profile_nickname_placeholder()}
        />
      }
      title={m.common_onboarding_nickname_title()}
      primary={{ label: m.common_next(), onClick: next, loading: saving }}
      busy={saving}
      error={error}
    >
      <div className="flex flex-col items-center gap-x4">
        <div className="w-full">
          <TextField
            label={m.common_profile_nickname_label()}
            description={m.common_onboarding_nickname_max({ max: NICKNAME_MAX_LENGTH })}
            value={nickname}
            onValueChange={({ value }) => {
              setNickname(value);
              setFieldError(null);
            }}
            invalid={!!fieldError}
            errorMessage={fieldError ?? undefined}
          >
            <TextFieldInput
              placeholder={m.common_profile_nickname_placeholder()}
              maxLength={NICKNAME_MAX_LENGTH}
            />
          </TextField>
        </div>
        <ActionButton
          variant="neutralWeak"
          size="small"
          onClick={() => {
            setNickname(randomNickname());
            setFieldError(null);
          }}
        >
          <PrefixIcon svg={<IconArrowClockwiseCircularLine />} />
          {m.common_onboarding_nickname_reroll()}
        </ActionButton>
      </div>
    </OnboardingStepLayout>
  );
}

/**
 * 앱 프로필에 보일 모습 — 동전과 입력하는 닉네임. 정원·화분은 그리지 않는다 (화분은 포트폴리오라 가입
 * 단계에서 보이면 헷갈린다, 사용자 결정 2026-11-29).
 */
function ProfilePreview({ avatar, name }: { avatar: SeedAvatarVariant; name: string }) {
  useCopyVersion();
  return (
    <figure
      aria-label={m.common_onboarding_profile_preview()}
      className="bg-bg-neutral-weak flex flex-col items-center gap-x3 rounded-r6 px-x4 py-x8"
    >
      <CoinAvatar coin={coinOf(avatar)} size={72} />
      <span className="t6-bold text-fg-neutral max-w-full truncate">{name}</span>
    </figure>
  );
}
