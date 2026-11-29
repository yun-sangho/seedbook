import { lazy, Suspense } from "react";

/**
 * 개발용 FAB (`dev-fab.tsx`). 앱 dev 서버(브라우저·Seedbook Dev)에서만 그린다. `process.env.NODE_ENV` 는 빌드가
 * 상수로 바꾸므로(`vite.config.ts` `define`) 운영 빌드에서는 아래 조건이 거짓으로 접혀 FAB 코드가 번들에 들어가지
 * 않는다. 테스트(`NODE_ENV=test`)에서도 그리지 않는다.
 */
const DevFab = process.env.NODE_ENV === "development" ? lazy(() => import("./dev-fab")) : null;

export function DevTools() {
  if (!DevFab) return null;
  return (
    <Suspense fallback={null}>
      <DevFab />
    </Suspense>
  );
}
