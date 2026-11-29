"use client";

import { useEffect, useState } from "react";
import { StorageChoiceScreen } from "@mobile/components/storage-choice-screen";
import { accountStorage } from "@mobile/lib/account-storage";
import { APP_HOME } from "@mobile/lib/device";
import { useHideSplash } from "@mobile/lib/native/splash";
import {
  initialOnboardingStep,
  ONBOARDING_PROGRESS_KEY,
  type OnboardingStep,
} from "../utils/onboarding-flow";
import { NicknameStep } from "./nickname-step";

/** 흐름이 끝나면 여는 홈 (하단 탭 홈). 포트폴리오는 여기서 만든다. */
export const ONBOARDING_HOME_PATH = APP_HOME;

/** 이전 앱의 첫 가입 흐름이 남긴 진행 기록을 지운다. */
export function clearOnboardingProgress() {
  accountStorage.removeItem(ONBOARDING_PROGRESS_KEY);
}

/**
 * 첫 가입 흐름 (약관 동의 뒤, 새 가입자만): 닉네임 → 저장 방식 → 빈 홈. 닉네임은 서버 프로필에 저장되므로
 * 앱을 껐다 켜면 저장 방식부터 이어 간다.
 */
export function OnboardingFlow({
  needsProfile,
  defaultNickname,
  onDone,
}: {
  needsProfile: boolean;
  defaultNickname: string;
  onDone: () => void;
}) {
  useHideSplash();
  const [step, setStep] = useState<OnboardingStep>(() => initialOnboardingStep({ needsProfile }));

  // 저장 방식 화면부터는 주소를 홈으로 둔다 — 클라우드를 골라 새로 불러와도 홈이 열린다.
  useEffect(() => {
    if (step === "storage") {
      window.history.replaceState(window.history.state, "", ONBOARDING_HOME_PATH);
    }
  }, [step]);

  if (step === "nickname") {
    return <NicknameStep defaultNickname={defaultNickname} onDone={() => setStep("storage")} />;
  }
  return <StorageChoiceScreen current={null} allowLater onDone={onDone} />;
}
