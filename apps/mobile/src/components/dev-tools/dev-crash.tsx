import { useSyncExternalStore } from "react";
import type { ErrorBoundaryScope } from "@mobile/components/error-boundary";

/**
 * 개발용: 오류 화면(`components/error-boundary.tsx`)을 확인하려고 일부러 렌더 오류를 낸다. 개발용 FAB 의
 * "오류 화면" 에서 고르면 그 범위의 경계 안 `DevCrashPoint` 가 던진다. 다시 시도(`reloadApp`)하면 풀린다.
 * `process.env.NODE_ENV` 는 빌드 때 상수라 운영 빌드에서는 아무것도 그리지 않는 쪽만 남는다.
 */
let crashScope: ErrorBoundaryScope | null = null;
const listeners = new Set<() => void>();

export function triggerDevCrash(scope: ErrorBoundaryScope): void {
  crashScope = scope;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function DevCrashPointImpl({ scope }: { scope: ErrorBoundaryScope }) {
  const current = useSyncExternalStore(
    subscribe,
    () => crashScope,
    () => null
  );
  if (current === scope) throw new Error(`dev crash (${scope})`);
  return null;
}

function NoCrash(_: { scope: ErrorBoundaryScope }) {
  return null;
}

export const DevCrashPoint = process.env.NODE_ENV === "development" ? DevCrashPointImpl : NoCrash;
