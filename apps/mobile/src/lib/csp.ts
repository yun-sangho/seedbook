/**
 * Content-Security-Policy. 소개 사이트는 운영 Caddy 가 헤더로(`buildSiteContentSecurityPolicy`), 앱 화면은 빌드가
 * `index.html` meta 로(`buildAppContentSecurityPolicy`) 건다 — 둘 다 정적 파일이라 nonce 가 없고 인라인
 * 스크립트도 두지 않는다.
 *
 * - script: 같은 출처의 번들 파일만. 네이티브 앱의 Capacitor 브리지는 페이지 밖에서 주입되므로
 *   (iOS WKUserScript, Android addDocumentStartJavaScript) 정책의 영향을 받지 않는다.
 * - style: React·차트가 `style="..."` 속성을 그려 `'unsafe-inline'` 이 필요하다.
 * - 네트워크 요청은 같은 출처로만 (`/api/*`), 앱 번들은 API 서버까지. 외부 시세 API 는 서버가 부른다.
 */

type Directive = [string, ...string[]];

function policyDirectives(isDev: boolean, connectSources: string[] = []): Directive[] {
  return [
    ["default-src", "'self'"],
    // 개발 모드의 React 는 에러 스택을 eval 로 복원한다.
    ["script-src", "'self'", ...(isDev ? ["'unsafe-eval'"] : [])],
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

/**
 * 소개 사이트 (apps/site — 미리 그린 정적 HTML, 운영 Caddy 가 헤더로 건다: `deploy/caddy/seedbook.caddy`, 이 값과 같은지
 * `apps/server/test/deploy/caddy-config.test.ts` 가 본다 — 바꾸면 운영 Caddyfile 도 손으로 바꾼다). API 도
 * 같은 출처.
 */
export function buildSiteContentSecurityPolicy(): string {
  return serialize(policyDirectives(false));
}

/**
 * 앱 화면 (Vite SPA, `index.html`). 빌드가 `index.html` 의 `<meta http-equiv>` 로 건다 (앱 번들은 헤더를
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
  const directives = policyDirectives(isDev, apiOrigins);
  return serialize(directives.filter(([name]) => name !== "frame-ancestors"));
}
