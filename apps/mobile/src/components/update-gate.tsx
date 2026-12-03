import { type ReactNode, useEffect, useState } from "react";
import { LiveUpdateRunner } from "@mobile/components/live-update-runner";
import { checkUpdateRequired, storeUrlFor } from "@mobile/lib/app-update";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { isBundledApp } from "@mobile/lib/native/bundled-app";
import { useHideSplash } from "@mobile/lib/native/splash";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";

/**
 * 앱 강제 업데이트 (`lib/app-update.ts`). 번들 앱이 시작할 때와 다시 앞으로 올 때 서버의
 * `minSupportedVersion` 을 확인하고, 이 앱이 그보다 낮으면 앱 대신 업데이트 화면을 보인다.
 * 확인을 기다리지 않고 앱을 먼저 그린다 — 오프라인 시작을 늦추지 않는다.
 */
export function UpdateGate({ children }: { children: ReactNode }) {
  const [required, setRequired] = useState(false);

  useEffect(() => {
    if (!isBundledApp()) return;
    let cancelled = false;
    const check = () => {
      void checkUpdateRequired().then((result) => {
        if (!cancelled) setRequired(result);
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") check();
    };
    check();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (required) return <UpdateRequiredScreen storeUrl={storeUrlFor(navigator.userAgent)} />;
  return <>{children}</>;
}

/**
 * 업데이트 화면. 앱 대신 그리지만 OTA 번들 확인·적용은 계속한다 (`LiveUpdateRunner`) — 이 화면이 뜬 기기도
 * 새 번들(더 높은 버전)을 받아 다음 실행 때 풀려나고, 앱이 여기까지 떴다고 알려 내장 번들로 되돌리지 않는다.
 */
export function UpdateRequiredScreen({ storeUrl }: { storeUrl: string | null }) {
  useHideSplash();
  useCopyVersion();
  return (
    <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col items-center justify-center gap-x4 p-x6 text-center">
      <LiveUpdateRunner />
      <h1 className="t7-bold">{m.error_update_required_title()}</h1>
      <p className="t5-regular text-fg-neutral-muted break-keep">
        {m.error_update_required_description()}
      </p>
      {storeUrl && (
        <ActionButton asChild variant="neutralSolid" size="large">
          <a href={storeUrl} target="_blank" rel="noreferrer">
            {m.error_update_required_action()}
          </a>
        </ActionButton>
      )}
    </main>
  );
}
