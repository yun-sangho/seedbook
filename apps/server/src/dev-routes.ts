import { createApp, type RouteTable } from "@server/app";
import * as authDevLogin from "@server/routes/auth/dev-login/route";
import * as devNotifications from "@server/routes/dev/notifications/route";

/**
 * dev 전용 라우트. 운영 라우트 표(`app.ts` `ROUTES`)에 넣지 않고 dev 서버(`scripts/dev-server.mjs`)만 `createDevApi`
 * 로 붙인다 — 운영 서버 빌드(`src/main.ts`·`src/cli.ts` 에서 닿는 코드)는 이 파일을 import 하지 않으므로 dev 로그인·
 * dev 시나리오가 운영 묶음에 들어가지 않고, 운영에서 이 경로는 404 다 (`dev-routes.test.ts`).
 */
export const DEV_ROUTES: RouteTable = [
  // 개발용 빠른 로그인 — dev 시나리오를 처음 상태로 되돌려 그 사용자로 들어간다.
  ["/auth/dev-login", authDevLogin],
  // 알림함 예시 알림·공지 (개발용 FAB "알림").
  ["/dev/notifications", devNotifications],
];

/** dev 서버의 `/api` — 운영 라우트에 dev 라우트를 더한다. */
export function createDevApi() {
  return createApp({ devRoutes: DEV_ROUTES });
}
