"use client";

import { useState } from "react";
import { IconArrowClockwiseCircularLine } from "@karrotmarket/react-monochrome-icon";
import { CoinAvatar } from "@mobile/components/coin-avatar";
import { authClient } from "@mobile/lib/auth-client";
import { coinRimOf, otherCoinAvatar } from "@mobile/lib/seed-identity/coin-avatar";
import {
  NICKNAME_ERROR_MESSAGES,
  NICKNAME_MAX_LENGTH,
  nicknameError,
  normalizeNickname,
} from "@mobile/lib/seed-identity/profile";
import { profileImageKey } from "@mobile/lib/seed-identity/profile-image";
import type { SeedAvatarVariant } from "@mobile/lib/seed-identity/seed-avatar";
import { randomNickname } from "@mobile/lib/seed-identity/seed-nickname";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { PrefixIcon } from "@seed-design/react";

/**
 * 프로필(동전·닉네임) 편집 상태. 저장은 `updateUser` — 서버도 같은 규칙으로 검사한다. 동전은 아바타 키로
 * 저장한다 (`lib/seed-identity/coin-avatar.ts`). 옛 앱에서 고른 식물(`plant:` 키)은 저장할 때 뺀다 —
 * 프로필은 동전만 쓴다.
 */
export function useProfileDraft(initial: { avatar: SeedAvatarVariant; nickname: string }) {
  const [avatar, setAvatar] = useState(initial.avatar);
  const [nickname, setNickname] = useState(initial.nickname);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reroll = (options: { nickname: boolean }) => {
    setAvatar(otherCoinAvatar(avatar));
    if (options.nickname) {
      setNickname(randomNickname());
      setError(null);
    }
  };

  const changeNickname = (value: string) => {
    setNickname(value);
    setError(null);
  };

  /** 저장에 성공하면 true. */
  const save = async (): Promise<boolean> => {
    const invalid = nicknameError(nickname);
    if (invalid) {
      setError(NICKNAME_ERROR_MESSAGES[invalid]);
      return false;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await authClient.updateUser({
        name: normalizeNickname(nickname),
        image: profileImageKey({ seed: avatar, plantPortfolioId: null }),
      });
      if (result?.error) throw new Error(result.error.message ?? "update failed");
      return true;
    } catch {
      setError("저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    avatar,
    nickname,
    error,
    saving,
    reroll,
    changeNickname,
    save,
  };
}

export type ProfileDraft = ReturnType<typeof useProfileDraft>;

/** 큰 동전 + 다른 모양(가입 단계는 닉네임도 함께 다시 뽑기) + 닉네임 입력. */
export function ProfileFields({
  draft,
  rerollNickname,
  avatarSize,
}: {
  draft: ProfileDraft;
  /** 다시 뽑기가 닉네임도 새로 뽑는지 (가입 단계). */
  rerollNickname: boolean;
  avatarSize: number;
}) {
  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-x5">
      <CoinAvatar rim={coinRimOf(draft.avatar)} size={avatarSize} />
      <ActionButton
        variant="neutralWeak"
        size="small"
        onClick={() => draft.reroll({ nickname: rerollNickname })}
      >
        <PrefixIcon svg={<IconArrowClockwiseCircularLine />} />
        {rerollNickname ? "다시 뽑기" : "다른 모양"}
      </ActionButton>
      <div className="w-full">
        <TextField
          label="닉네임"
          description={`실명이 아니어도 괜찮아요 · ${NICKNAME_MAX_LENGTH}자까지`}
          value={draft.nickname}
          onValueChange={({ value }) => draft.changeNickname(value)}
          invalid={!!draft.error}
          errorMessage={draft.error ?? undefined}
        >
          <TextFieldInput placeholder="닉네임" maxLength={NICKNAME_MAX_LENGTH} />
        </TextField>
      </div>
    </div>
  );
}
