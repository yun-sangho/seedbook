"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useBiometricLoginDeps } from "@mobile/hooks/use-biometric-login-deps";
import { useBiometryLabel } from "@mobile/hooks/use-biometry-label";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { noteSignedInForAppLock } from "@mobile/lib/native/app-lock";
import { type BiometryName, biometryKind } from "@mobile/lib/native/biometric";
import {
  hasBiometricLoginOnDevice,
  isSignedOutMarked,
  type SignInResult,
  signInWithBiometricLogin,
} from "@mobile/lib/native/biometric-login";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";

function failureMessage(result: SignInResult, label: BiometryName): string | null {
  switch (result) {
    case "invalidated":
      return m.error_login_biometric_invalidated();
    case "unavailable":
      return m.error_login_biometric_unavailable({ kind: biometryKind(label) });
    case "failed":
      return m.error_login_failed();
    default:
      return null;
  }
}

export function sessionStorageOrNull(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * 로그인 화면의 "Face ID(지문)로 로그인" 버튼. 네이티브 앱에서 이 기기의 금고에 생체 인증 로그인
 * 토큰이 있을 때만 보인다. 앱을 열면 프롬프트를 한 번 자동으로 띄운다 — 방금 직접 로그아웃했으면 제외.
 */
export function BiometricSignInButton({ callbackURL }: { callbackURL: string }) {
  useCopyVersion();
  const deps = useBiometricLoginDeps();
  const biometryLabel = useBiometryLabel();
  const [enrolled, setEnrolled] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const autoPromptedRef = useRef(false);

  // 금고(Keychain/Keystore)에 토큰이 있을 때만 — 없으면 프롬프트를 띄워 봐야 실패한다.
  useEffect(() => {
    if (!deps) return;
    let cancelled = false;
    void hasBiometricLoginOnDevice(deps).then((value) => {
      if (!cancelled) setEnrolled(value);
    });
    return () => {
      cancelled = true;
    };
  }, [deps]);

  const signIn = useCallback(async () => {
    if (!deps || !biometryLabel) return;
    setPending(true);
    setMessage(null);
    const result = await signInWithBiometricLogin(deps);
    if (result === "signed-in") {
      noteSignedInForAppLock();
      window.location.href = callbackURL;
      return;
    }
    setPending(false);
    if (result === "invalidated") setEnrolled(false);
    setMessage(failureMessage(result, biometryLabel));
  }, [deps, biometryLabel, callbackURL]);

  useEffect(() => {
    if (!enrolled || !biometryLabel || autoPromptedRef.current) return;
    autoPromptedRef.current = true;
    const session = sessionStorageOrNull();
    if (session && isSignedOutMarked(session)) return;
    void signIn();
  }, [enrolled, biometryLabel, signIn]);

  if (!biometryLabel) return null;
  return (
    <>
      {enrolled && (
        <ActionButton variant="neutralSolid" size="large" onClick={signIn} loading={pending}>
          {m.common_login_biometric({ kind: biometryKind(biometryLabel) })}
        </ActionButton>
      )}
      {message && (
        <p role="alert" className="t4-regular text-fg-neutral-muted text-center break-keep">
          {message}
        </p>
      )}
    </>
  );
}
