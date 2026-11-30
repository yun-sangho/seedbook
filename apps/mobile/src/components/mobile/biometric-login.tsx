"use client";

import { useEffect, useState } from "react";
import { IconFaceViewfinderLine, IconFingerprintLine } from "@karrotmarket/react-monochrome-icon";
import { useBiometricLoginDeps } from "@mobile/hooks/use-biometric-login-deps";
import { useBiometryLabel } from "@mobile/hooks/use-biometry-label";
import { useSession } from "@mobile/lib/auth-client";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { APP_LOCK_GRACE_MS } from "@mobile/lib/native/app-lock";
import { type BiometryName, biometryKind } from "@mobile/lib/native/biometric";
import {
  biometricProtectionEnabledFor,
  disableBiometricProtection,
  dismissBiometricLoginOffer,
  type EnrollResult,
  enableBiometricProtection,
  shouldOfferBiometricLogin,
} from "@mobile/lib/native/biometric-login";
import { syncPrivacyScreenWithAppLock } from "@mobile/lib/native/privacy-screen";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import { ListButtonItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

interface SessionInfo {
  userId: string;
  createdAt: Date;
}

function useSessionInfo(): SessionInfo | null {
  const { data } = useSession();
  const userId: unknown = data?.user?.id;
  const createdAt: unknown = data?.session?.createdAt;
  if (typeof userId !== "string" || !createdAt) return null;
  return { userId, createdAt: new Date(createdAt as string | Date) };
}

function biometryIcon(label: BiometryName) {
  return label === "Face ID" ? <IconFaceViewfinderLine /> : <IconFingerprintLine />;
}

const GRACE_MINUTES = APP_LOCK_GRACE_MS / 60_000;

/** 잠금은 켰는데 로그인 등록이 안 됐을 때의 안내. */
function loginFailureMessage(login: EnrollResult): string | null {
  if (login === "enrolled") return null;
  if (login === "reauth-required") {
    return m.settings_biometric_login_reauth();
  }
  return m.settings_biometric_login_failed();
}

/**
 * "다음부터 Face ID(지문)로 잠금을 풀고 로그인할까요?" 를 묻는다. 홈 탭에 둔다 — 가입(약관 동의·닉네임 →
 * 저장 방식)을 마치고 홈이 보일 때 묻고, 로그인 화면·가입 도중·링크로 연 다른 화면에서는 묻지 않는다.
 * 이미 가입한 사용자가 새 기기에서 로그인하면 홈에 들어갈 때 묻는다. 네이티브 앱에서 생체 인증을 쓸 수 있고,
 * 이 기기에 이 계정의 생체 인증 로그인이 없고, 로그인한 지 하루가 안 됐을 때만 (`shouldOfferBiometricLogin`).
 * "나중에" 를 고르면 이 기기에서 다시 묻지 않는다 (설정에서 켤 수 있다). 켜면 앱 잠금과 생체 인증 로그인을
 * 함께 켜고, 그때 처음으로 시스템 생체 인증(iOS 는 Face ID 허용 알림)이 뜬다.
 */
export function BiometricLoginOffer() {
  useCopyVersion();
  const deps = useBiometricLoginDeps();
  const biometryLabel = useBiometryLabel();
  const session = useSessionInfo();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const userId = session?.userId;
  const sessionCreatedAt = session?.createdAt.getTime();
  useEffect(() => {
    if (!deps || !biometryLabel || !userId || sessionCreatedAt === undefined) return;
    const offer = shouldOfferBiometricLogin(deps.storage, {
      userId,
      sessionCreatedAt: new Date(sessionCreatedAt),
      now: new Date(),
    });
    if (offer) setOpen(true);
  }, [deps, biometryLabel, userId, sessionCreatedAt]);

  if (!deps || !biometryLabel || !userId) return null;

  const close = () => {
    dismissBiometricLoginOffer(deps.storage);
    setOpen(false);
  };

  const enable = async () => {
    setBusy(true);
    const result = await enableBiometricProtection(deps, userId);
    void syncPrivacyScreenWithAppLock();
    setBusy(false);
    // 취소하면 다이얼로그를 그대로 둔다. 켰으면 (로그인 등록이 안 됐어도) 닫고 다시 묻지 않는다.
    if (result.status === "enabled") close();
  };

  return (
    <AlertDialogRoot open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.common_biometric_offer_title({ kind: biometryKind(biometryLabel) })}
          </AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <div className="flex w-full gap-x2">
            <AlertDialogAction variant="neutralWeak" size="large" flexGrow onClick={close}>
              {m.common_later()}
            </AlertDialogAction>
            {/* 결과를 보고 닫는다 — 취소하면 다이얼로그를 그대로 둔다. */}
            <ActionButton
              variant="neutralSolid"
              size="large"
              flexGrow
              loading={busy}
              onClick={enable}
            >
              {m.common_biometric_offer_enable()}
            </ActionButton>
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialogRoot>
  );
}

/**
 * 설정 메뉴의 "Face ID(지문) 사용" 스위치. 앱 잠금과 생체 인증 로그인을 함께 켜고 끈다 (2026-11-28
 * 사용자 결정 — 둘을 따로 두면 하나만 켜져 헷갈린다). 네이티브 앱에서 생체 인증을 쓸 수 있을 때만 보인다.
 */
export function BiometricSettingItem() {
  useCopyVersion();
  const deps = useBiometricLoginDeps();
  const biometryLabel = useBiometryLabel();
  const session = useSessionInfo();
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const userId = session?.userId;
  // 기기 저장소의 표시만 믿지 않고 금고(Keychain/Keystore)에 토큰이 남아 있는지 함께 본다.
  useEffect(() => {
    if (!deps || !userId) return;
    let cancelled = false;
    void biometricProtectionEnabledFor(deps, userId).then((value) => {
      if (!cancelled) setEnabled(value);
    });
    return () => {
      cancelled = true;
    };
  }, [deps, userId]);

  if (!deps || !biometryLabel || !userId) return null;

  const toggle = async () => {
    setMessage(null);
    if (enabled) {
      await disableBiometricProtection(deps, userId);
      void syncPrivacyScreenWithAppLock();
      setEnabled(false);
      return;
    }
    const result = await enableBiometricProtection(deps, userId);
    void syncPrivacyScreenWithAppLock();
    if (result.status === "cancelled") return;
    setEnabled(true);
    setMessage(loginFailureMessage(result.login));
  };

  const status = enabled
    ? m.settings_biometric_on({ minutes: GRACE_MINUTES })
    : m.settings_biometric_off();
  return (
    <ListButtonItem
      prefix={<Icon svg={biometryIcon(biometryLabel)} />}
      title={m.settings_biometric_title({ kind: biometryKind(biometryLabel) })}
      detail={message ?? status}
      onClick={toggle}
    />
  );
}
