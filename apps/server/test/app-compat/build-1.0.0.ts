import {
  arrayOf,
  bool,
  date,
  int,
  isNull,
  literal,
  nullable,
  num,
  obj,
  recordOf,
  type Shape,
  semver,
  str,
} from "./shape";

/**
 * iOS 1.0.0(6) 내장 번들(커밋 `7382b2ad`, `@seedbook/domain/supported-builds`)이 부르는 동기화 밖 API — 그 커밋의
 * 앱 코드에서 옮겨 적은 **고정 사본**이다. 지금 앱 코드를 import 하지 않는다: 앱과 서버가 함께 바뀌어도 이 빌드는
 * 기기에 그대로 남는다. 바이너리가 지원 목록에 있는 동안 고치지 않는다 (서버를 이 사본에 맞춘다).
 *
 * - 요청: 앱이 보내는 메서드·경로·body 그대로.
 * - 응답: 앱이 기대는 상태 코드와, 앱이 읽는 키·타입만 (`shape.ts` — 서버가 키를 더하는 것은 괜찮다).
 * - 순서대로 재생한다 (`build-1.0.0.db.test.ts`) — 앞 응답을 다음 요청이 쓴다 (동의 버전, 문구 버전).
 *
 * 동기화 v2 (`/api/sync/v2/*`)는 옛 앱 재생 테스트(`old-app-replay.db.test.ts`)가, better-auth 자체 경로
 * (`/api/auth/*` — 로그인·세션·생체 인증)는 여기서 보지 않는다.
 */

export type CompatMethod = "GET" | "POST" | "PUT" | "DELETE";

/** 재생 중 앞 응답과 테스트가 만든 값. */
export interface CompatContext {
  /** 지금까지 받은 응답 body (`name` → JSON). */
  responses: Record<string, unknown>;
  /** 테스트가 종목 표에 넣은 종목. */
  stock: { market: string; ticker: string; name: string };
  /** 앱이 만든 계좌 id (uuid). */
  accountId: string;
  /** 기기 설치 id (uuid). */
  installId: string;
}

export interface CompatCall {
  name: string;
  method: CompatMethod;
  path: string | ((ctx: CompatContext) => string);
  /** 고정 body. */
  body?: unknown;
  /** 앞 응답·테스트 값으로 만드는 body. */
  bodyFrom?: (ctx: CompatContext) => unknown;
  /** `accountFetch` 로 보낸다 — 계정 헤더(`x-seedbook-account`)가 붙는다. */
  account?: boolean;
  /** 앱이 기대는 상태 코드. */
  status: number;
  /** 앱이 읽는 응답 모양. 없으면 body 를 보지 않는다. */
  response?: Shape;
  /** 재생하지 않는 이유 (외부 연동 등). 라우트가 붙어 있는지만 본다 (`build-1.0.0.test.ts`). */
  skipReplay?: string;
}

const legalVersion = (document: string) =>
  obj({
    document: literal(document),
    version: str,
    title: str,
    effectiveDate: date,
    requiresConsent: bool,
    summary: nullable(str),
    body: str,
  });

/** `consent-client.ts` `isDocumentLike` + 동의 화면이 읽는 `change`. */
const consentDocument = obj({
  document: str,
  title: str,
  version: str,
  effectiveDate: str,
  change: nullable(obj({ summary: nullable(str), effectiveDate: str })),
});

/** `parseSnapshotPayloads` (7382b2ad) 가 받는 기록 하나. */
const accountSnapshot = obj({
  accountId: str,
  date,
  stockValue: int,
  cashValue: int,
  totalValue: int,
  holdingCount: int,
  missingPriceCount: int,
  oldestPriceDate: nullable(date),
});

/** `parseLatestAppBundleResponse` (7382b2ad) 의 번들 하나. */
const appBundleOffer = obj({
  id: str,
  appVersion: semver,
  build: str,
  url: str,
  checksum: str,
  signature: str,
});

/** 앱이 PUT 하는 알림 설정 — 늘 객체 전체 (`notification-settings-store.ts`). */
const NOTIFICATION_SETTINGS = {
  goal: true,
  drift: false,
  driftRepeat: "every3days",
  rebalancing: true,
  mutedPortfolioIds: ["3f1c2a9e-8b4d-4e6f-9a1b-2c3d4e5f6a7b"],
};

const PUSH_TOKEN = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
const BUNDLE_ID = "7382b2ad1234-42";

export const BUILD_1_0_0_CALLS: readonly CompatCall[] = [
  // 시작: 업데이트 게이트 (`lib/app-update.ts` → `parseAppConfig`)
  {
    name: "app-config",
    method: "GET",
    path: "/api/app-config",
    status: 200,
    response: obj({ minSupportedVersion: semver, latestVersion: semver }),
  },
  // 로그인 화면 Apple 버튼 (`apple-sign-in-button.tsx` — `apple === true` 일 때만)
  {
    name: "auth-providers",
    method: "GET",
    path: "/api/auth-providers",
    status: 200,
    response: obj({ apple: bool }),
  },
  // 지금 문구 (`lib/live-copy.ts` `parseCopy` — texts 값이 하나라도 문자열이 아니면 전체를 버린다)
  {
    name: "copy",
    method: "GET",
    path: "/api/copy?locale=ko",
    status: 200,
    response: obj({ locale: literal("ko"), version: str, texts: recordOf(str) }),
  },
  {
    name: "copy-unchanged",
    method: "GET",
    path: (ctx) =>
      `/api/copy?locale=ko&version=${encodeURIComponent((ctx.responses.copy as { version: string }).version)}`,
    status: 304,
  },
  // 약관·처리방침 화면 (`load-legal-document.ts` — 검증 없이 cast)
  {
    name: "legal-terms",
    method: "GET",
    path: "/api/legal/terms/versions",
    status: 200,
    response: obj({ versions: arrayOf(legalVersion("terms"), { min: 1 }) }),
  },
  {
    name: "legal-privacy",
    method: "GET",
    path: "/api/legal/privacy/versions",
    status: 200,
    response: obj({ versions: arrayOf(legalVersion("privacy"), { min: 1 }) }),
  },
  // 동의 게이트 (`lib/consent-client.ts`) — 동의 전: documents 가 비거나 모양이 틀리면 게이트에서 막힌다
  {
    name: "consents-pending",
    method: "GET",
    path: "/api/me/consents",
    account: true,
    status: 200,
    response: obj({
      agreed: literal(false),
      newSignUp: bool,
      documents: arrayOf(consentDocument, { min: 1 }),
    }),
  },
  // 동의 기록 — 화면이 보여 준 버전을 그대로 돌려보낸다 (409 면 앱을 다시 연다)
  {
    name: "consents-agree",
    method: "POST",
    path: "/api/me/consents",
    account: true,
    bodyFrom: (ctx) => ({
      versions: Object.fromEntries(
        (
          ctx.responses["consents-pending"] as {
            documents: Array<{ document: string; version: string }>;
          }
        ).documents.map((d) => [d.document, d.version])
      ),
    }),
    status: 200,
  },
  {
    name: "consents-agreed",
    method: "GET",
    path: "/api/me/consents",
    account: true,
    status: 200,
    response: obj({ agreed: literal(true) }),
  },
  // 저장 방식 (`storage-choice.ts`·`first-open-storage-mode.ts`·`storage-mode-sync.tsx`)
  {
    name: "storage-mode",
    method: "GET",
    path: "/api/me/storage-mode",
    account: true,
    status: 200,
    response: obj({ storageMode: literal("local", "cloud"), chosen: bool, inUse: bool }),
  },
  {
    name: "storage-mode-first-choice",
    method: "PUT",
    path: "/api/me/storage-mode",
    account: true,
    body: { storageMode: "cloud", onlyIfUnchosen: true },
    status: 200,
  },
  // 다른 기기에서 이미 골랐으면 409 → 앱을 다시 연다
  {
    name: "storage-mode-first-choice-again",
    method: "PUT",
    path: "/api/me/storage-mode",
    account: true,
    body: { storageMode: "cloud", onlyIfUnchosen: true },
    status: 409,
  },
  {
    name: "storage-mode-settings",
    method: "PUT",
    path: "/api/me/storage-mode",
    account: true,
    body: { storageMode: "local" },
    status: 200,
  },
  // 화면 설정 (`lib/preferences.ts` — GET 은 `parseAccountPreferences`, PUT 은 키 하나씩)
  {
    name: "preferences",
    method: "GET",
    path: "/api/me/preferences",
    account: true,
    status: 200,
    response: obj({}),
  },
  ...[
    { holdingsSortOption: "priceDesc" },
    { accountSortOption: "evalAsc" },
    { portfolioStockSortOption: "nameAsc" },
    { rebalancingTaskSort: "evalDesc" },
  ].map(
    (body): CompatCall => ({
      name: `preferences-${Object.keys(body)[0]}`,
      method: "PUT",
      path: "/api/me/preferences",
      account: true,
      body,
      status: 200,
    })
  ),
  // 알림 설정 (`notification-settings-store.ts`)
  {
    name: "notification-settings",
    method: "GET",
    path: "/api/me/notification-settings",
    account: true,
    status: 200,
    response: obj({
      settings: obj({
        goal: bool,
        drift: bool,
        driftRepeat: literal("once", "daily", "every3days", "weekly"),
        rebalancing: bool,
        mutedPortfolioIds: arrayOf(str),
      }),
      saved: bool,
    }),
  },
  {
    name: "notification-settings-save",
    method: "PUT",
    path: "/api/me/notification-settings",
    account: true,
    body: NOTIFICATION_SETTINGS,
    status: 200,
  },
  // 알림함 (`notification-inbox-store.ts` → `readNotificationInbox`)
  {
    name: "notifications",
    method: "GET",
    path: "/api/me/notifications?include=notice",
    account: true,
    status: 200,
    response: obj({
      items: arrayOf(
        obj({
          key: str,
          kind: literal("goal", "drift", "rebalancing", "notice"),
          title: str,
          body: str,
          createdAt: str,
        })
      ),
      unread: num,
    }),
  },
  {
    name: "notifications-read-keys",
    method: "POST",
    path: "/api/me/notifications/read",
    account: true,
    body: { keys: ["notice:1"] },
    status: 200,
  },
  {
    name: "notifications-read-all",
    method: "POST",
    path: "/api/me/notifications/read",
    account: true,
    body: { all: true },
    status: 200,
  },
  // 푸시 기기 등록 (`lib/native/notifications.ts`)
  {
    name: "push-device-register",
    method: "PUT",
    path: "/api/me/push-devices",
    account: true,
    body: {
      token: PUSH_TOKEN,
      platform: "ios",
      appId: "ing.boogie.seedbook",
      environment: "production",
      kinds: ["goal", "drift", "rebalancing", "notice"],
    },
    status: 200,
  },
  {
    name: "push-device-unregister",
    method: "DELETE",
    path: "/api/me/push-devices",
    account: true,
    body: { token: PUSH_TOKEN },
    status: 200,
  },
  // Apple 로그인 뒤 authorization code (`lib/native/apple-token.ts`, 계정 헤더 없음)
  {
    name: "apple-token",
    method: "POST",
    path: "/api/me/apple-token",
    body: { authorizationCode: "c1a2b3", bundleId: "ing.boogie.seedbook" },
    status: 204,
    skipReplay: "Apple 서버에 code 를 바꾸러 간다 (외부 연동)",
  },
  // 계좌 총액 일별 기록 (`account-value-history-storage.ts` — POST 는 `parseSnapshotPayloads` 가 낸 8칸 그대로).
  // 서버는 이 표를 지우고 껍데기만 남겼다 (`value-records/retired-routes.ts`): POST 는 받기만 하고 200, GET 은 빈 목록 —
  // 앱은 목록을 기기 기록과 합칠 뿐이라 빈 목록이어도 모드 전환이 끝난다.
  {
    name: "account-snapshots-save",
    method: "POST",
    path: "/api/account-snapshots",
    account: true,
    bodyFrom: (ctx) => ({
      snapshots: [
        {
          accountId: ctx.accountId,
          date: "2026-11-28",
          stockValue: 1250000,
          cashValue: 50000,
          totalValue: 1300000,
          holdingCount: 3,
          missingPriceCount: 0,
          oldestPriceDate: null,
        },
      ],
    }),
    status: 200,
  },
  {
    name: "account-snapshots",
    method: "GET",
    path: "/api/account-snapshots",
    account: true,
    status: 200,
    response: obj({ snapshots: arrayOf(accountSnapshot) }),
  },
  // 시세 (`stock-price-store.ts`, 계정 헤더 없음 — 검증 없이 cast 해 기기에 캐시한다)
  {
    name: "stock-prices",
    method: "POST",
    path: "/api/stocks/prices",
    bodyFrom: (ctx) => ({ items: [{ market: ctx.stock.market, ticker: ctx.stock.ticker }] }),
    status: 200,
    response: obj({
      prices: arrayOf(
        obj({
          market: str,
          ticker: str,
          close: num,
          date: str,
          asOf: str,
          kind: literal("realtime", "close"),
        }),
        { min: 1 }
      ),
    }),
  },
  // 계좌 가격 기록 채우기 (`account-value-history-storage.ts` — 100종목 × 180일 단위)
  {
    name: "stock-price-history",
    method: "POST",
    path: "/api/stocks/price-history",
    account: true,
    bodyFrom: (ctx) => ({
      items: [{ market: ctx.stock.market, ticker: ctx.stock.ticker }],
      from: "2026-06-01",
      to: "2026-11-27",
    }),
    status: 200,
    response: obj({
      prices: arrayOf(
        obj({
          market: str,
          ticker: str,
          closes: arrayOf(obj({ date: str, close: num }), { min: 1 }),
        }),
        { min: 1 }
      ),
    }),
  },
  // 종목 검색 (`use-stock-search.ts`, 계정 헤더 없음 — `results` 를 그대로 쓴다)
  {
    name: "stock-search",
    method: "GET",
    path: (ctx) => `/api/stocks/search?q=${encodeURIComponent(ctx.stock.name)}`,
    status: 200,
    response: obj({
      results: arrayOf(obj({ market: str, ticker: str, name: str, currency: str }), { min: 1 }),
    }),
  },
  // OTA 확인 (`lib/native/live-update.ts` → `parseLatestAppBundleResponse`)
  {
    name: "app-bundle-latest",
    method: "GET",
    path: (ctx) =>
      `/api/app-bundle/latest?native=1.0.0&channel=production&device=${ctx.installId}&current=${BUNDLE_ID}`,
    status: 200,
    response: obj({
      bundle: (value, path) => (value === null ? isNull(value, path) : appBundleOffer(value, path)),
    }),
  },
  // OTA 적용 결과 보고 (응답은 보지 않는다)
  {
    name: "app-bundle-report",
    method: "POST",
    path: "/api/app-bundle/reports",
    bodyFrom: (ctx) => ({ bundleId: BUNDLE_ID, installId: ctx.installId, outcome: "applied" }),
    status: 200,
  },
  // 동의 거부 (`consent-client.ts` — `deleted === true` 일 때만 계정이 지워진 것으로 본다). 계정을 지울 수 있어 마지막.
  {
    name: "consents-decline",
    method: "DELETE",
    path: "/api/me/consents",
    account: true,
    status: 200,
    response: obj({ deleted: bool }),
  },
];
