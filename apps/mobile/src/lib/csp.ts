/**
 * Content-Security-Policy. 소개 사이트는 서버가 헤더로(`buildSiteContentSecurityPolicy`), 앱 화면은 빌드가
 * `index.html` meta 로(`buildAppContentSecurityPolicy`) 건다 — 둘 다 nonce 없이 인라인 스크립트를 두지 않는다.
 * 서버가 그리는 페이지(예전 Next)가 다시 생기면 요청마다 nonce 를 만들어 `buildContentSecurityPolicy` 를 건다.
 *
 * - script: nonce 가 있는 스크립트와 그 스크립트가 불러온 것만 (`strict-dynamic`). 네이티브 앱의
 *   Capacitor 브리지는 페이지 밖에서 주입되므로 (iOS WKUserScript, Android addDocumentStartJavaScript)
 *   정책의 영향을 받지 않는다.
 * - style: React·차트가 SSR HTML 에 `style="..."` 속성을 그려 `'unsafe-inline'` 이 필요하다. 여기에
 *   nonce 를 섞으면 `'unsafe-inline'` 이 무시되므로 넣지 않는다.
 * - 네트워크 요청은 같은 출처로만 (`/api/*`). 외부 시세 API 는 서버가 부른다.
 * - 앱 화면(SPA)은 nonce 없이 `buildAppContentSecurityPolicy` 를 쓴다.
 */

export const CSP_NONCE_HEADER = "x-nonce";

export function createCspNonce(): string {
  return btoa(crypto.randomUUID());
}

type Directive = [string, ...string[]];

function policyDirectives(
  scriptSources: string[],
  isDev: boolean,
  connectSources: string[] = []
): Directive[] {
  return [
    ["default-src", "'self'"],
    // 개발 모드의 React 는 서버 에러 스택을 eval 로 복원한다.
    ["script-src", "'self'", ...scriptSources, ...(isDev ? ["'unsafe-eval'"] : [])],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "blob:", "data:"],
    ["font-src", "'self'"],
    ["connect-src", "'self'", ...connectSources],
    ["worker-src", "'self'"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
    // http dev 서버 (localhost, Android 에뮬레이터 10.0.2.2) 에서는 https 로 올리면 깨진다.
    ...(isDev ? [] : [["upgrade-insecure-requests"] as Directive]),
  ];
}

function serialize(directives: Directive[]): string {
  return directives.map((directive) => directive.join(" ")).join("; ");
}

/** 서버가 요청마다 그리는 페이지 (지금은 없다). 요청마다 nonce 를 받는다. */
export function buildContentSecurityPolicy({
  nonce,
  isDev,
}: {
  nonce: string;
  isDev: boolean;
}): string {
  return serialize(policyDirectives([`'nonce-${nonce}'`, "'strict-dynamic'"], isDev));
}

/**
 * 소개 사이트 (apps/site — 미리 그린 정적 HTML, `apps/server/src/site/static-site.ts` 가 헤더로 건다). nonce 가 없고
 * 인라인 스크립트도 두지 않는다 — 스크립트는 같은 출처의 번들 파일만, API 도 같은 출처.
 */
export function buildSiteContentSecurityPolicy(): string {
  return serialize(policyDirectives([], false));
}

/**
 * 앱 화면 (Vite SPA, `index.html`). 정적 파일이라 nonce 가 없고 인라인 스크립트도 두지 않는다 —
 * 스크립트는 같은 출처의 번들 파일만. 빌드가 `index.html` 의 `<meta http-equiv>` 로 건다 (앱 번들은 헤더를
 * 줄 서버가 없다). `frame-ancestors` 는 meta 에서 무시되므로 뺀다.
 *
 * `apiOrigins`: 앱 번들이 부르는 API 서버 (앱 origin 은 `capacitor://localhost` 라 `'self'` 가 아니다,
 * `lib/native/bundled-app.ts`).
 */
export function buildAppContentSecurityPolicy({
  isDev,
  apiOrigins = [],
}: {
  isDev: boolean;
  apiOrigins?: string[];
}): string {
  const directives = policyDirectives([], isDev, apiOrigins);
  return serialize(directives.filter(([name]) => name !== "frame-ancestors"));
}
