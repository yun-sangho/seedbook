"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconLockLine } from "@karrotmarket/react-monochrome-icon";
import { useBiometryLabel } from "@mobile/hooks/use-biometry-label";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  appSessionStorage,
  clearAppLockSeen,
  isAppLockEnabled,
  readAppLockSeen,
  recordAppLockSeen,
  shouldLockOnLaunch,
  shouldLockOnReturn,
} from "@mobile/lib/native/app-lock";
import { setAppCovered } from "@mobile/lib/native/app-lock-state";
import {
  availableBiometryLabel,
  biometryKind,
  verifyBiometric,
} from "@mobile/lib/native/biometric";
import { syncPrivacyScreenWithAppLock } from "@mobile/lib/native/privacy-screen";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/**
 * 앱 잠금 화면. 네이티브 앱에서 잠금을 켰을 때만 동작한다 — 앱을 새로 띄우거나 백그라운드에
 * `APP_LOCK_GRACE_MS` 이상 있다가 돌아오면 화면 전체를 가리고 생체 인증을 요청한다
 * (`lib/native/app-lock.ts`). 페이지만 다시 로드된 경우(로그인 직후, 새로고침)는 잠금이 풀린 화면이
 * 유예 시간 안에 보였으면 다시 잠그지 않는다.
 */
export function AppLockOverlay() {
  useCopyVersion();
  const biometryLabel = useBiometryLabel();
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const verifyingRef = useRef(false);

  const lock = useCallback(() => {
    lockedRef.current = true;
    setLocked(true);
    setAppCovered(true);
    clearAppLockSeen(appSessionStorage());
  }, []);

  const unlock = useCallback(async () => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    const passed = await verifyBiometric(m.common_app_lock_reason());
    verifyingRef.current = false;
    if (!passed) return;
    lockedRef.current = false;
    setLocked(false);
    setAppCovered(false);
    recordAppLockSeen(appSessionStorage(), Date.now());
  }, []);

  // 앱 전환기 가리기를 앱 잠금 설정에 맞춘다 (켜고 끌 때는 그 스위치가 맞춘다).
  useEffect(() => {
    void syncPrivacyScreenWithAppLock();
  }, []);

  // 페이지를 새로 그렸을 때: 잠금이 켜져 있고 잠금이 풀린 화면이 유예 시간 안에 보인 적이 없으면, 생체 인증을 쓸 수
  // 있을 때 잠근다. 잠그지 않기로 정해지면 가림을 푼다 (`app-lock-state.ts` — 그때까지 딥링크를 기다리게 한다).
  useEffect(() => {
    const lockNow = shouldLockOnLaunch({
      enabled: isAppLockEnabled(getDeviceStorage()),
      lastSeenAt: readAppLockSeen(appSessionStorage()),
      now: Date.now(),
    });
    if (!lockNow) {
      setAppCovered(false);
      return;
    }
    let cancelled = false;
    void availableBiometryLabel().then((label) => {
      if (cancelled) return;
      if (!label) {
        setAppCovered(false);
        return;
      }
      lock();
      void unlock();
    });
    return () => {
      cancelled = true;
    };
  }, [lock, unlock]);

  // 로그아웃하면(이 화면이 사라지면) 다음 로그인에서 다시 정할 때까지 가린 것으로 둔다.
  useEffect(() => () => setAppCovered(true), []);

  useEffect(() => {
    if (!biometryLabel) return;
    // 잠금이 풀린 화면이 가려지는 시각을 남긴다. 잠금 해제 중에 뜨는 인증 시트도 hidden 을 보낼 수 있다.
    const noteSeen = () => {
      if (!lockedRef.current && !verifyingRef.current) {
        recordAppLockSeen(appSessionStorage(), Date.now());
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        noteSeen();
        return;
      }
      if (lockedRef.current) return;
      const lockNow = shouldLockOnReturn({
        enabled: isAppLockEnabled(getDeviceStorage()),
        hiddenAt: readAppLockSeen(appSessionStorage()),
        now: Date.now(),
      });
      if (lockNow) {
        lock();
        void unlock();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", noteSeen);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", noteSeen);
    };
  }, [biometryLabel, lock, unlock]);

  if (!locked) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={m.common_app_lock_label()}
      data-covers-tab-bar=""
      className="bg-bg-layer-default fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-x4 p-x6 text-center"
    >
      <Icon svg={<IconLockLine />} size="x10" />
      <div className="flex flex-col gap-x1">
        <p className="t6-bold">{m.common_app_lock_title()}</p>
        <p className="t4-regular text-fg-neutral-subtle">{m.common_app_lock_reason()}</p>
      </div>
      <ActionButton size="large" onClick={unlock}>
        {m.common_app_lock_unlock({ kind: biometryLabel ? biometryKind(biometryLabel) : "none" })}
      </ActionButton>
    </div>
  );
}
