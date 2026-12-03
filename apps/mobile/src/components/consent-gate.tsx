import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppLoading } from "@mobile/components/app-loading";
import { ConsentScreen } from "@mobile/components/consent-screen";
import { refreshSession } from "@mobile/lib/auth-client";
import {
  type ConsentStatus,
  fetchConsentStatus,
  withRememberedConsent,
} from "@mobile/lib/consent-client";
import { onConsentRecheck } from "@mobile/lib/consent-recheck";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";
import type { LegalNotice } from "@seedbook/domain/legal/catalog";

const NO_NOTICES: LegalNotice[] = [];

/** 앱이 열린 뒤 동의를 다시 확인하는 최소 간격 (앱 복귀·데이터 요청 401 마다 묻지 않게). */
export const CONSENT_RECHECK_INTERVAL_MS = 30_000;
const LegalNoticesContext = createContext<LegalNotice[]>(NO_NOTICES);

/** 시행일 전에 안내할 약관 개정 (동의를 확인할 때 함께 받는다). */
export function useLegalNotices(): LegalNotice[] {
  return useContext(LegalNoticesContext);
}

/**
 * 현재 약관에 동의하지 않았으면 앱 대신 동의 화면을 보여 준다. 동의를 확인하지 못하면 이 기기에서 이 계정이
 * 동의한 기록이 있을 때만 연다 (`withRememberedConsent`) — 없으면 다시 시도 화면.
 * 앱을 연 뒤에도 앱 복귀·데이터 요청 401 때 다시 확인한다 (기억한 동의로 열었으면 바로 다음 기회에).
 * 서버도 동의 전에는 데이터 API 를 거절한다 (`lib/auth-server.ts`).
 */
export function ConsentGate({ children }: { children: ReactNode }) {
  useCopyVersion();
  const [status, setStatus] = useState<ConsentStatus | null>(null);

  const lastCheck = useRef(0);
  const load = useCallback(async () => {
    setStatus(null);
    lastCheck.current = Date.now();
    const checked = await fetchConsentStatus();
    // 확인하지 못하고 기억한 동의로 열면, 앱 복귀·401 때 간격을 기다리지 않고 다시 확인한다.
    if (checked.kind === "failed") lastCheck.current = 0;
    setStatus(withRememberedConsent(checked));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  // 앱을 연 뒤에도 약관이 개정되거나 동의가 사라질 수 있다 — 그러면 서버가 데이터 API 를 401 로 거절해
  // 동기화가 멈춘다. 앱으로 돌아올 때와 데이터 요청이 401 일 때 다시 확인해, 동의가 필요하면 동의 화면을
  // 보인다. 확인하지 못하면(오프라인·세션 없음) 화면은 그대로 두고 세션을 다시 확인한다 — 세션이 없으면
  // 로그인 화면으로 간다 (`AuthGate`).
  const opened = status?.kind === "agreed";
  useEffect(() => {
    if (!opened) return;
    let cancelled = false;
    let checking = false;
    const recheck = async () => {
      if (checking || Date.now() - lastCheck.current < CONSENT_RECHECK_INTERVAL_MS) return;
      checking = true;
      lastCheck.current = Date.now();
      try {
        const next = await fetchConsentStatus();
        if (cancelled) return;
        if (next.kind === "failed") {
          refreshSession();
          return;
        }
        setStatus(withRememberedConsent(next));
      } finally {
        checking = false;
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void recheck();
    };
    const stop = onConsentRecheck(() => void recheck());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [opened]);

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
  return <AppLoading label={m.common_data_loading()} />;
}
