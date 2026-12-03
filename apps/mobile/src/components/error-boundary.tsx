import { Component, type ErrorInfo, type ReactNode, useState } from "react";
import { DevCrashPoint } from "@mobile/components/dev-tools/dev-crash";
import { reloadApp } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { useHideSplash } from "@mobile/lib/native/splash";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { m } from "@seedbook/domain/copy";

/**
 * 어디서 잡는가: `app` 은 앱 전체(`main.tsx` — 게이트·로그인·가입 단계 포함), `screen` 은 스택 화면 하나의
 * 내용(`app/_stack/screens.tsx`) — 앱바(뒤로가기)·탭 막대는 그대로 두고 그 내용 자리에만 오류 화면을 그린다.
 */
export type ErrorBoundaryScope = "app" | "screen";

interface Props {
  scope: ErrorBoundaryScope;
  children: ReactNode;
}

/**
 * 렌더 중 예외를 잡아 흰 화면 대신 오류 화면을 보인다. 다시 시도는 앱을 새로 시작한다 (`reloadApp()` — 기기
 * 저장을 마친 뒤). 오류는 콘솔에 남긴다 (오류를 서버로 보내는 길은 아직 없다). 개발용 FAB 의 "오류 화면" 이
 * 일부러 오류를 내는 자리(`DevCrashPoint`)도 여기 둔다 — 운영 빌드에서는 빠진다.
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`[error-boundary] ${this.props.scope}`, error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.failed) return <ErrorScreen scope={this.props.scope} />;
    return (
      <>
        <DevCrashPoint scope={this.props.scope} />
        {this.props.children}
      </>
    );
  }
}

export function ErrorScreen({ scope }: { scope: ErrorBoundaryScope }) {
  // 앱 전체가 시작 중에 실패하면 스플래시가 남아 있다.
  useHideSplash();
  useCopyVersion();
  const [retrying, setRetrying] = useState(false);
  const section = (
    <ResultSection
      title={m.error_screen_crashed_title()}
      description={<span className="break-keep">{m.error_screen_crashed_description()}</span>}
      primaryActionProps={{
        children: m.common_retry(),
        loading: retrying,
        onClick: () => {
          setRetrying(true);
          void reloadApp();
        },
      }}
    />
  );
  if (scope === "screen") return <div className="flex min-h-full flex-col">{section}</div>;
  return <main className="bg-bg-layer-default flex h-dvh w-full flex-col">{section}</main>;
}
