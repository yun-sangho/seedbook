"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { ConsentScreen } from "@mobile/components/consent-screen";
import {
  type ConsentStatus,
  fetchConsentStatus,
  withRememberedConsent,
} from "@mobile/lib/consent-client";
import type { LegalNotice } from "@mobile/lib/legal/catalog";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { offlineSession } from "@mobile/lib/offline-session";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";
import { Loader2 } from "lucide-react";

const NO_NOTICES: LegalNotice[] = [];
const LegalNoticesContext = createContext<LegalNotice[]>(NO_NOTICES);

/** 시행일 전에 안내할 약관 개정 (동의를 확인할 때 함께 받는다). */
export function useLegalNotices(): LegalNotice[] {
  return useContext(LegalNoticesContext);
}

/**
 * 현재 약관에 동의하지 않았으면 앱 대신 동의 화면을 보여 준다. 동의를 확인하지 못해도 열지 않는다.
 * 서버도 동의 전에는 데이터 API 를 거절한다 (`lib/auth-server.ts`). 네이티브 앱은 오프라인이면 마지막으로
 * 확인한 동의로 연다 (`withRememberedConsent`).
 */
export function ConsentGate({ children }: { children: ReactNode }) {
  useCopyVersion();
  const [status, setStatus] = useState<ConsentStatus | null>(null);

  const load = useCallback(async () => {
    setStatus(null);
    setStatus(withRememberedConsent(await fetchConsentStatus(), offlineSession.enabled()));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (status?.kind === "agreed") {
    return (
      <LegalNoticesContext.Provider value={status.notices}>{children}</LegalNoticesContext.Provider>
    );
  }
  if (status?.kind === "required") {
    return <ConsentScreen newSignUp={status.newSignUp} documents={status.documents} />;
  }
  if (status?.kind === "failed") {
    return (
      <main className="bg-bg-layer-default text-fg-neutral flex h-dvh w-full flex-col items-center justify-center gap-x4 p-x6 text-center">
        <p className="t5-regular break-keep">{m.error_server_unreachable()}</p>
        <ActionButton variant="neutralSolid" size="large" onClick={load}>
          {m.common_retry()}
        </ActionButton>
      </main>
    );
  }
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-screen h-screen flex items-center justify-center"
    >
      <Loader2 className="w-6 h-6 animate-spin text-fg-neutral-subtle" />
      <span className="sr-only">{m.common_consent_checking()}</span>
    </div>
  );
}
