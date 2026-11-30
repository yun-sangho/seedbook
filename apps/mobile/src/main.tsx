import "./globals.css";
import "@seed-design/css/base.css";
// SEED 브랜드 토큰을 Seedbook 잎 초록으로 (base.css 바로 뒤, 소개 사이트도 같은 파일).
import "./seed-brand.css";
import { StrictMode, Suspense } from "react";
import { MobileStack } from "@mobile/app/_stack/mobile-stack";
import { AuthGate } from "@mobile/components/auth-gate";
import { DevTools } from "@mobile/components/dev-tools/dev-tools";
import { HydrationGate } from "@mobile/components/hydration-gate";
import { LiveCopyRunner } from "@mobile/components/live-copy-runner";
import { LiveUpdateRunner } from "@mobile/components/live-update-runner";
import { BiometricLoginOffer } from "@mobile/components/mobile/biometric-login";
import { SystemBackButton } from "@mobile/components/mobile/system-back-button";
import { ThemeProvider } from "@mobile/components/theme-provider";
import { UpdateGate } from "@mobile/components/update-gate";
import { NotificationPrompt } from "@mobile/features/notifications/components/notification-prompt";
import { bundledAppPath, isBundledApp } from "@mobile/lib/native/bundled-app";
import { registerServiceWorker } from "@mobile/lib/service-worker";
import { createRoot } from "react-dom/client";

/**
 * 앱 화면의 시작점 (옛 Next `app/layout.tsx` + `app/m/layout.tsx`). 화면은 Stackflow 스택이
 * URL 을 보고 그린다 (`app/_stack`). 웹 서버는 앱 경로(`/home`·`/accounts/...` 등, `lib/device.ts`)에 이 index.html 을 주고, 번들 앱은
 * 앱 셸이 이 파일을 연다 (`lib/native/bundled-app.ts`).
 */
function App() {
  // 화면 모드(클래스·SEED 색 모드·상태바)는 ThemeProvider 가 건다.
  return (
    <ThemeProvider>
      <SystemBackButton />
      {/* 지금 문구(서버)를 받는다 — 로그인·업데이트 화면도 문구를 쓰므로 모든 게이트 밖. */}
      <LiveCopyRunner />
      {/* 개발용 FAB — dev 빌드에서만, 로그인·가입 단계를 포함한 모든 화면 위 (운영 빌드에서는 빠진다). */}
      <DevTools />
      <UpdateGate>
        <HydrationGate>
          {/* 앱이 여기까지 떠야 OTA 번들이 정상으로 떴다고 알린다 (못 알리면 자동 롤백). */}
          <LiveUpdateRunner />
          <AuthGate>
            <Suspense fallback={null}>
              <MobileStack />
            </Suspense>
            {/* 로그인 직후 한 번, 생체 인증 로그인을 켤지 묻는다 (네이티브 앱). */}
            <BiometricLoginOffer />
            {/* 목표·목표 비중을 저장하거나 리밸런싱을 시작한 바로 뒤 한 번, 그 알림을 받을지 묻는다 (네이티브 앱·클라우드 저장). */}
            <NotificationPrompt />
          </AuthGate>
        </HydrationGate>
      </UpdateGate>
    </ThemeProvider>
  );
}

const bundled = isBundledApp();
// 번들 앱은 웹 서버의 경로 정리(apps/web/proxy.ts)를 거치지 않는다 — 스택이 주소를 읽기 전에 맞춘다.
if (bundled) {
  const pathname = bundledAppPath(window.location.pathname);
  if (pathname !== window.location.pathname) {
    window.history.replaceState(null, "", `${pathname}${window.location.search}`);
  }
}

const container = document.getElementById("root");
// copy-ignore: 개발자용 오류 — index.html 이 깨졌을 때만 난다
if (!container) throw new Error("#root 가 없다 (index.html)");
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// 서비스 워커는 웹 서버가 주는 화면(모바일 웹)에만 — 번들 앱은 화면을 이미 기기에 갖고 있다.
if (!bundled) registerServiceWorker();
