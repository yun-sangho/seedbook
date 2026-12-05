/**
 * 앱 경로 규칙.
 *
 * 앱 화면(Vite SPA, SEED Design)은 네이티브 앱 번들로만 쓴다 — 앱이 주소를 정리하고(`decideAppRoute`,
 * `lib/native/bundled-app.ts`), 앱 dev 서버(vite.config.ts)가 같은 규칙으로 브라우저에 앱 화면을 준다.
 * 운영 웹 서버(`apps/server/src/web.ts`)는 앱 화면을 주지 않는다 — 브라우저가 앱 경로를 열면 소개 페이지로
 * 보낸다 (`decideWebRoute`, 2026-12 모바일 웹 종료).
 *
 * 이 파일은 순수 함수만 둔다 — 운영 서버, 앱, 앱 dev 서버, 테스트가 함께 쓴다.
 */

/** 옛 Next 모바일 트리 prefix. 지금은 공개 URL 로 돌려보내기만 한다 (옛 북마크). */
const MOBILE_TREE_PREFIX = "/m";

/**
 * 앱 홈 (정원). 같은 도메인의 `/` 가 소개 페이지라 홈은 `/home` 이다. 번들 앱은 `/` 로 열려 여기로 온다.
 */
export const APP_HOME = "/home";

/** 저장소 모드·백업 설정. 예전 PC 관리 화면(`/admin`)도 여기로 보낸다. */
const APP_SETTINGS = "/settings";
const LEGACY_ADMIN = "/admin";

/** 브라우저가 운영 웹에서 앱 경로로 들어오면 보낼 소개 페이지 (앱 설치 안내가 있다). */
const LANDING = "/";

/**
 * 앱 화면의 최상위 경로. 서버가 최상위 주소로 주는 파일(`apps/server/public`)은 이 이름을 쓰지 않는다
 * (apps/server `test/web/app-routes.test.ts` 가 확인한다, 사이트 페이지는 apps/site `pages.test.ts`).
 */
export const APP_SECTIONS = [APP_HOME, "/accounts", "/portfolios", "/rebalancing", APP_SETTINGS];

const APP_PAGE_PATTERNS = [
  /^\/home$/,
  // 알림함 (루트 탭 앱바의 알림 벨) · 알림 지우기 (알림함 앱바의 휴지통).
  /^\/home\/notifications$/,
  /^\/home\/notifications\/delete$/,
  /^\/accounts$/,
  /^\/accounts\/[^/]+$/,
  // 그달 총액 (총 평가금액의 달) · 계좌의 그달 기록 (계좌 "기록" 탭의 달).
  /^\/accounts\/total\/[^/]+$/,
  /^\/accounts\/[^/]+\/records\/[^/]+$/,
  /^\/portfolios$/,
  /^\/portfolios\/[^/]+$/,
  // 포트폴리오의 그달 기록 (포트폴리오 "기록" 탭의 달).
  /^\/portfolios\/[^/]+\/records\/[^/]+$/,
  // 포트폴리오 종목 탭의 종목 추가 · 비중 수정.
  /^\/portfolios\/[^/]+\/(stocks|weights)$/,
  // 포트폴리오의 지난 목표 목록 (목표 탭의 "지난 목표 보기").
  /^\/portfolios\/[^/]+\/goals$/,
  // 포트폴리오의 목표 하나 (지난 목표 목록에서 누르면) · 목표 만들기(`/goals/new`).
  /^\/portfolios\/[^/]+\/goals\/[^/]+$/,
  // 진행 중 목표의 목표 금액 고치기.
  /^\/portfolios\/[^/]+\/goals\/[^/]+\/edit$/,
  /^\/rebalancing$/,
  // 계좌 리밸런싱 계산(`/:accountId`) 과 새 리밸런싱(`/new`).
  /^\/rebalancing\/[^/]+$/,
  // 리밸런싱 2단계 (거래 가능 금액·권장 매매).
  /^\/rebalancing\/[^/]+\/plan$/,
  /^\/rebalancing\/sessions\/[^/]+$/,
  // 리밸런싱 매매 하나의 체결 수량·가격 입력.
  /^\/rebalancing\/sessions\/[^/]+\/trades\/[^/]+$/,
  /^\/settings$/,
  // 설정 하위 화면. 로그인 수단 연결은 제공자 화면을 다녀와 이 주소로 돌아온다.
  /^\/settings\/(login-methods|profile|storage|theme|data|notifications|delete-account|terms|privacy)$/,
  // 알림 설정 → 포트폴리오 알림 기준.
  /^\/settings\/notifications\/drift$/,
  // 이용약관·개인정보처리방침의 한 버전.
  /^\/settings\/(terms|privacy)\/[^/]+$/,
];

/** 앱 화면 하나의 경로인지 (구역 아래라도 정해진 화면이 아니면 아니다). */
export function isAppPagePath(pathname: string): boolean {
  return APP_PAGE_PATTERNS.some((pattern) => pattern.test(pathname));
}

/**
 * 옛 앱 경로(2026-11 까지 모든 화면이 `/assets` 아래였다). 옛 번들의 주소·북마크가 이 경로로 올 수 있어
 * 지우지 않는다.
 */
const LEGACY_APP_PREFIX = "/assets";
const LEGACY_SECTIONS: Record<string, string> = {
  investments: "/accounts",
  portfolio: "/portfolios",
  rebalancing: "/rebalancing",
  settings: APP_SETTINGS,
};

/** 옛 `/assets/...` 경로의 새 경로. 옛 경로가 아니면 `null`, 지금은 없는 화면이면 홈. */
export function currentAppPath(legacyPathname: string): string | null {
  if (!matchesPrefix(legacyPathname, LEGACY_APP_PREFIX)) return null;
  const [section, ...rest] = legacyPathname.slice(LEGACY_APP_PREFIX.length + 1).split("/");
  const current = section ? LEGACY_SECTIONS[section] : undefined;
  if (!current) return APP_HOME;
  return [current, ...rest].join("/");
}

/**
 * 네이티브 앱 셸(`apps/mobile`, Capacitor)이 WebView User-Agent 뒤에 붙이는 표시.
 * `apps/mobile/capacitor.config.ts` 의 `appendUserAgent` 와 같아야 한다.
 */
export const NATIVE_APP_UA_MARKER = "SeedbookApp";

export function isNativeAppUserAgent(userAgent: string | undefined): boolean {
  return userAgent?.includes(NATIVE_APP_UA_MARKER) ?? false;
}

/** iPad 앱은 UA 가 Mac 처럼 보일 수 있어, 앱 중 Android 가 아닌 것을 iOS 앱으로 본다. */
export function isIosAppUserAgent(userAgent: string | undefined): boolean {
  return isNativeAppUserAgent(userAgent) && !userAgent?.includes("Android");
}

export type AppRouteDecision =
  | { type: "pass" }
  | { type: "app" }
  | { type: "redirect"; pathname: string };

export type WebRouteDecision = { type: "pass" } | { type: "redirect"; pathname: string };

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** 앱 구역·옛 앱 경로(`/assets`·`/admin`·`/m`) 인지. 정해진 화면이 아니어도 앱 구역 아래면 앱 경로다. */
function isAppPath(pathname: string): boolean {
  return [...APP_SECTIONS, LEGACY_APP_PREFIX, LEGACY_ADMIN, MOBILE_TREE_PREFIX].some((prefix) =>
    matchesPrefix(pathname, prefix)
  );
}

/**
 * 운영 웹 서버(`apps/server/src/web.ts`)의 경로 규칙. 앱 화면은 네이티브 앱으로만 쓰므로, 브라우저(휴대폰·태블릿·
 * 데스크탑·설치된 PWA·옛 셸 모두)가 앱 경로를 열면 소개 페이지로 보낸다. 옛 `/m/...` 의 사이트 페이지
 * (`/m/terms` 등)는 공개 URL 로 돌려보낸다.
 */
export function decideWebRoute(pathname: string): WebRouteDecision {
  if (matchesPrefix(pathname, MOBILE_TREE_PREFIX)) {
    const stripped = pathname.slice(MOBILE_TREE_PREFIX.length);
    if (stripped !== "" && !isAppPath(stripped)) return { type: "redirect", pathname: stripped };
  }
  return isAppPath(pathname) ? { type: "redirect", pathname: LANDING } : { type: "pass" };
}

/**
 * 앱(번들 앱·앱 dev 서버)의 경로 규칙: 앱 화면(`app`)을 그릴지, 다른 주소로 옮길지, 앱 밖(`pass`)인지.
 */
export function decideAppRoute(
  pathname: string,
  options: { nativeApp?: boolean } = {}
): AppRouteDecision {
  // 네이티브 앱은 랜딩 대신 홈으로 연다.
  if (options.nativeApp && pathname === "/") {
    return { type: "redirect", pathname: APP_HOME };
  }

  // 내부 트리를 직접 노출하지 않는다 — 공개 URL 로 돌려보낸 뒤 다시 판별.
  if (matchesPrefix(pathname, MOBILE_TREE_PREFIX)) {
    const stripped = pathname.slice(MOBILE_TREE_PREFIX.length);
    return { type: "redirect", pathname: stripped === "" ? "/" : stripped };
  }

  const legacy = currentAppPath(pathname);
  if (legacy !== null) return { type: "redirect", pathname: legacy };

  if (isAppPagePath(pathname)) return { type: "app" };

  if (matchesPrefix(pathname, LEGACY_ADMIN)) {
    return { type: "redirect", pathname: APP_SETTINGS };
  }

  if (isAppPath(pathname)) {
    return { type: "redirect", pathname: APP_HOME };
  }

  return { type: "pass" };
}
