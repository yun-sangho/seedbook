import { MAX_PUSH_BYTES } from "@seedbook/domain";
import { MAX_BUNDLE_BYTES } from "@server/app-bundles/app-bundles";
import { auth } from "@server/lib/auth";
import { corsHeaders } from "@server/lib/cors";
import { createRateLimiter, type RateLimiter, rateLimitEnabled } from "@server/lib/rate-limit";
import * as accountSnapshots from "@server/routes/account-snapshots/route";
import * as accountValueEvents from "@server/routes/account-value-events/route";
import * as appBundleAdminBundle from "@server/routes/app-bundle/admin/bundles/[id]/route";
import * as appBundleAdminBundles from "@server/routes/app-bundle/admin/bundles/route";
import * as appBundleFile from "@server/routes/app-bundle/files/[id]/route";
import * as appBundleLatest from "@server/routes/app-bundle/latest/route";
import * as appBundleReports from "@server/routes/app-bundle/reports/route";
import * as appConfig from "@server/routes/app-config/route";
import * as authProviders from "@server/routes/auth-providers/route";
import * as copy from "@server/routes/copy/route";
import * as healthDeep from "@server/routes/health/deep/route";
import * as legalDocument from "@server/routes/legal/[document]/route";
import * as legalDocumentVersions from "@server/routes/legal/[document]/versions/route";
import * as meAppleToken from "@server/routes/me/apple-token/route";
import * as meConsents from "@server/routes/me/consents/route";
import * as meNotificationSettings from "@server/routes/me/notification-settings/route";
import * as meNotificationsHide from "@server/routes/me/notifications/hide/route";
import * as meNotificationsRead from "@server/routes/me/notifications/read/route";
import * as meNotifications from "@server/routes/me/notifications/route";
import * as mePreferences from "@server/routes/me/preferences/route";
import * as mePushDevices from "@server/routes/me/push-devices/route";
import * as meStorageMode from "@server/routes/me/storage-mode/route";
import * as portfolioSnapshots from "@server/routes/portfolio-snapshots/route";
import * as stocksPriceHistory from "@server/routes/stocks/price-history/route";
import * as stocksPrices from "@server/routes/stocks/prices/route";
import * as stocksSearch from "@server/routes/stocks/search/route";
import * as storageKey from "@server/routes/storage/[key]/route";
import * as syncMutations from "@server/routes/sync/mutations/route";
import * as syncPull from "@server/routes/sync/pull/route";
import * as syncV2Pull from "@server/routes/sync/v2/pull/route";
import * as syncV2Push from "@server/routes/sync/v2/push/route";
import * as valueRecords from "@server/routes/value-records/route";
import { serverVersion } from "@server/server-version";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

/**
 * API 서버 (`/api/*`). 라우트마다 표준 `Request → Response` 함수(`routes/<경로>/route.ts`)를 두고 여기서
 * 경로에 붙인다. 서버(`web.ts`)가 `/api/*` 를 `app.fetch` 로 넘긴다.
 */

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Method = (typeof METHODS)[number];

/**
 * 라우트 함수. 경로 매개변수(`:id`)는 Next 의 라우트 함수와 같은 모양(`{ params: Promise<…> }`)으로 넘긴다.
 * 매개변수 이름은 라우트마다 달라 `never` 로 받는다 — `ROUTES` 의 경로와 라우트가 읽는 이름은 `app.test.ts` 가 맞춰 본다.
 */
type RouteHandler = (
  request: Request,
  context: { params: Promise<never> }
) => Response | Promise<Response>;
type RouteModule = Partial<Record<Method, RouteHandler>>;
/** `/api` 아래 경로 → 라우트 모듈. 모듈이 내보낸 메서드만 붙는다. */
export type RouteTable = ReadonlyArray<readonly [path: string, module: RouteModule]>;

/**
 * 운영 라우트 표. dev 전용 라우트(개발용 빠른 로그인 등)는 여기 두지 않는다 — dev 서버만 `createApp` 에
 * `devRoutes` 로 더한다 (`dev-routes.ts`). 그래서 운영 서버 빌드에는 dev 라우트·dev 시나리오가 들어가지 않는다.
 */
export const ROUTES: RouteTable = [
  ["/account-snapshots", accountSnapshots],
  ["/account-value-events", accountValueEvents],
  ["/app-bundle/admin/bundles", appBundleAdminBundles],
  ["/app-bundle/admin/bundles/:id", appBundleAdminBundle],
  ["/app-bundle/files/:id", appBundleFile],
  ["/app-bundle/latest", appBundleLatest],
  ["/app-bundle/reports", appBundleReports],
  ["/app-config", appConfig],
  ["/auth-providers", authProviders],
  ["/copy", copy],
  ["/health/deep", healthDeep],
  ["/legal/:document", legalDocument],
  ["/legal/:document/versions", legalDocumentVersions],
  ["/me/apple-token", meAppleToken],
  ["/me/consents", meConsents],
  ["/me/notification-settings", meNotificationSettings],
  ["/me/notifications", meNotifications],
  ["/me/notifications/read", meNotificationsRead],
  ["/me/notifications/hide", meNotificationsHide],
  ["/me/preferences", mePreferences],
  ["/me/push-devices", mePushDevices],
  ["/me/storage-mode", meStorageMode],
  ["/portfolio-snapshots", portfolioSnapshots],
  ["/stocks/price-history", stocksPriceHistory],
  ["/stocks/prices", stocksPrices],
  ["/stocks/search", stocksSearch],
  ["/storage/:key", storageKey],
  ["/sync/mutations", syncMutations],
  ["/sync/pull", syncPull],
  ["/sync/v2/pull", syncV2Pull],
  ["/sync/v2/push", syncV2Push],
  ["/value-records", valueRecords],
];

export { serverVersion };

/**
 * `/api` 요청 body 의 최대 크기. 서버가 하나라 큰 body 를 메모리에 받다 멈추면 서비스 전체가 멈춘다 — 로그인 없이
 * 받는 라우트(`/app-bundle/reports`·better-auth)도 있어서 라우트가 읽기 전에 끊는다. 넘으면 413.
 * 기본 1MB, 더 큰 body 를 받는 라우트만 따로 둔다.
 */
export const DEFAULT_BODY_LIMIT = 1024 * 1024;
const BODY_LIMITS: Record<string, number> = {
  "/api/sync/v2/push": MAX_PUSH_BYTES,
  // 운영자 OTA 번들 업로드 (zip). 라우트가 같은 상한을 다시 본다.
  "/api/app-bundle/admin/bundles": MAX_BUNDLE_BYTES,
};

const limitBody = (maxSize: number) =>
  bodyLimit({ maxSize, onError: (c) => c.json({ error: "payload too large" }, 413) });

export type CreateAppOptions = {
  /** dev 서버만 더하는 라우트 (`dev-routes.ts`). 운영 라우트와 같은 방식으로, better-auth(`/auth/*`)보다 먼저 붙는다. */
  devRoutes?: RouteTable;
  /**
   * 요청 수 상한 (`lib/rate-limit.ts`). null 이면 끈다. 기본은 운영에서만 켠다 (`rateLimitEnabled`).
   * 앱(서버 프로세스)마다 버킷이 따로다.
   */
  rateLimiter?: RateLimiter | null;
};

export function createApp({
  devRoutes = [],
  rateLimiter = rateLimitEnabled() ? createRateLimiter() : null,
}: CreateAppOptions = {}) {
  const app = new Hono().basePath("/api");

  // 네이티브 앱(앱 번들, origin `capacitor://localhost`·`https://localhost`)의 CORS (`lib/cors.ts`).
  // 허용한 origin 의 preflight 에는 바로 204 로 답하고, 그 밖의 origin·같은 origin 요청은 그대로 넘긴다.
  app.use("*", async (c, next) => {
    const preflight = c.req.method === "OPTIONS";
    const headers = corsHeaders(
      {
        origin: c.req.header("origin") ?? null,
        requestedHeaders: c.req.header("access-control-request-headers") ?? null,
      },
      preflight
    );
    if (!headers) return next();
    if (preflight) return new Response(null, { status: 204, headers });
    await next();
    // 라우트가 돌려준 Response 의 헤더는 바꾸지 못할 수 있다 (fetch 응답 등) — 새 Response 로 감싼다.
    c.res = new Response(c.res.body, c.res);
    for (const [name, value] of Object.entries(headers)) c.res.headers.set(name, value);
  });

  // CORS 뒤에 둔다 — 429 에도 CORS 헤더가 붙어야 앱이 읽는다. body 를 읽기 전에 끊는다.
  if (rateLimiter) {
    app.use("*", async (c, next) => {
      const limited = rateLimiter.check(c.req.raw, c.req.path);
      if (!limited) return next();
      return c.json({ error: "too many requests" }, 429, {
        "retry-after": String(limited.retryAfterSeconds),
        "cache-control": "no-store",
      });
    });
  }

  // CORS 뒤에 둔다 — 413 에도 CORS 헤더가 붙어야 앱이 읽는다.
  const defaultLimit = limitBody(DEFAULT_BODY_LIMIT);
  const routeLimits = new Map(
    Object.entries(BODY_LIMITS).map(([path, size]) => [path, limitBody(size)])
  );
  app.use("*", (c, next) => (routeLimits.get(c.req.path) ?? defaultLimit)(c, next));

  // 배포 확인용. 응답한 서버 이미지의 커밋 sha 를 함께 준다. DB 는 보지 않는다 (프로세스가 떠 있는지만).
  app.get("/health", (c) =>
    c.json({ ok: true, version: serverVersion() }, 200, { "cache-control": "no-store" })
  );

  // better-auth(`/auth/*`)보다 먼저 — dev 라우트 `/auth/dev-login` 이 better-auth 로 가지 않게.
  for (const [path, module] of [...ROUTES, ...devRoutes]) {
    for (const method of METHODS) {
      const handler = module[method];
      if (!handler) continue;
      app.on(method, path, (c) =>
        handler(c.req.raw, { params: Promise.resolve(c.req.param() as never) })
      );
    }
  }

  // better-auth (로그인·콜백·세션·탈퇴·생체 인증). 카카오·애플 콜백 경로(`/api/auth/callback/*`)는 그대로다.
  app.on(["GET", "POST"], "/auth/*", (c) => auth.handler(c.req.raw));

  app.notFound((c) => c.json({ error: "not found" }, 404));
  app.onError((error, c) => {
    console.error("[api] unhandled error", c.req.method, c.req.path, error);
    return c.json({ error: "internal server error" }, 500);
  });

  return app;
}

export const app = createApp();
