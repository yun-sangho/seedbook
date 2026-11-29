"use client";

import { useState } from "react";
import { IconArrowClockwiseCircularLine } from "@karrotmarket/react-monochrome-icon";
import { CoinAvatar } from "@mobile/components/coin-avatar";
import { authClient } from "@mobile/lib/auth-client";
import { coinRimOf } from "@mobile/lib/seed-identity/coin-avatar";
import {
  NICKNAME_ERROR_MESSAGES,
  NICKNAME_MAX_LENGTH,
  nicknameError,
  normalizeNickname,
} from "@mobile/lib/seed-identity/profile";
import { profileImageKey } from "@mobile/lib/seed-identity/profile-image";
import { randomSignUpAvatar, type SeedAvatarVariant } from "@mobile/lib/seed-identity/seed-avatar";
import { randomNickname } from "@mobile/lib/seed-identity/seed-nickname";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { PrefixIcon } from "@seed-design/react";
import { OnboardingStepLayout } from "./onboarding-step-layout";

/**
 * 닉네임과 아바타 키를 저장한다. 앱은 그 키에서 프로필 동전을 그린다 (`lib/seed-identity/coin-avatar.ts`).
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

const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 시도해 주세요.";

export function NicknameStep({
  defaultNickname,
  onDone,
}: {
  /** 미리 채울 닉네임 (무작위 또는 이미 정한 이름). "나중에 하기" 도 이 값을 저장한다. */
  defaultNickname: string;
  onDone: () => void;
}) {
  const [avatar] = useState(() => randomSignUpAvatar());
  const [nickname, setNickname] = useState(defaultNickname);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"next" | "later" | null>(null);

  const save = async (value: string, kind: "next" | "later") => {
    setSaving(kind);
    setError(null);
    const ok = await saveProfile(value, avatar);
    setSaving(null);
    if (ok) onDone();
    else setError(SAVE_FAILED);
  };

  const next = () => {
    const invalid = nicknameError(nickname);
    if (invalid) {
      setFieldError(NICKNAME_ERROR_MESSAGES[invalid]);
      return;
    }
    void save(nickname, "next");
  };

  return (
    <OnboardingStepLayout
      hero={<ProfilePreview avatar={avatar} name={nickname.trim() || "닉네임"} />}
      title="어떻게 불러 드릴까요?"
      description="앱에서 보이는 이름이에요. 실명은 받지 않고, 프로필에서 언제든 바꿀 수 있어요."
      primary={{ label: "다음", onClick: next, loading: saving === "next" }}
      onLater={() => void save(defaultNickname, "later")}
      busy={saving !== null}
      error={error}
    >
      <div className="flex flex-col items-center gap-x4">
        <div className="w-full">
          <TextField
            label="닉네임"
            description={`${NICKNAME_MAX_LENGTH}자까지`}
            value={nickname}
            onValueChange={({ value }) => {
              setNickname(value);
              setFieldError(null);
            }}
            invalid={!!fieldError}
            errorMessage={fieldError ?? undefined}
          >
            <TextFieldInput placeholder="닉네임" maxLength={NICKNAME_MAX_LENGTH} />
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
          다른 닉네임 추천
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
  return (
    <figure
      aria-label="프로필 미리보기"
      className="bg-bg-neutral-weak flex flex-col items-center gap-x3 rounded-r6 px-x4 py-x8"
    >
      <CoinAvatar rim={coinRimOf(avatar)} size={72} />
      <span className="t6-bold text-fg-neutral max-w-full truncate">{name}</span>
      <figcaption className="t3-regular text-fg-neutral-subtle">앱에서 이렇게 보여요</figcaption>
    </figure>
  );
}
