"use client";

import { type ReactNode, useEffect, useState } from "react";
import { type DeviceStorage, getDeviceStorage, reloadApp } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { useHideSplash } from "@mobile/lib/native/splash";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { m } from "@seedbook/domain/copy";

/**
 * 기기 저장소(앱 SQLite)를 열거나 준비하지 못하면 앱 대신 오류 화면을 보인다 (`DeviceStorage.isUnavailable`).
 * 다른 저장소로 대신하지 않는다 — 그동안 입력한 데이터가 다음 실행 때 보이지 않는다. 다시 시도는 앱을 새로
 * 시작한다 (`reloadApp()`, 저장소를 다시 연다). 준비를 기다리는 동안은 자식을 그린다 (`HydrationGate` 가
 * 로딩 화면을 보인다).
 */
export function DeviceStorageGate({
  storage = getDeviceStorage(),
  children,
}: {
  storage?: DeviceStorage;
  children: ReactNode;
}) {
  const [unavailable, setUnavailable] = useState(() => storage.isUnavailable());

  useEffect(() => {
    let cancelled = false;
    void storage.whenReady().then(() => {
      if (!cancelled) setUnavailable(storage.isUnavailable());
    });
    return () => {
      cancelled = true;
    };
  }, [storage]);

  if (unavailable) return <DeviceStorageErrorScreen />;
  return <>{children}</>;
}

export function DeviceStorageErrorScreen() {
  useHideSplash();
  useCopyVersion();
  const [retrying, setRetrying] = useState(false);
  return (
    <main className="bg-bg-layer-default flex h-dvh w-full flex-col">
      <ResultSection
        title={m.error_device_storage_title()}
        description={<span className="break-keep">{m.error_device_storage_description()}</span>}
        primaryActionProps={{
          children: m.common_retry(),
          loading: retrying,
          onClick: () => {
            setRetrying(true);
            void reloadApp();
          },
        }}
      />
    </main>
  );
}
