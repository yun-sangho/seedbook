import { type NextRequest, NextResponse } from "next/server";
import { buildContentSecurityPolicy, CSP_NONCE_HEADER, createCspNonce } from "@mobile/lib/csp";
import { decideWebRoute } from "@mobile/lib/device";
import { corsHeaders } from "@web/lib/cors";

/**
 * 앱 화면은 네이티브 앱 번들로만 쓴다 (2026-12 모바일 웹 종료). 브라우저(휴대폰·태블릿·데스크탑·설치된 PWA)가
 * 앱 경로(`/home`·`/accounts/...`, 옛 `/assets`·`/m`·`/admin`)를 열면 앱 설치 안내가 있는 소개 페이지(`/`)로
 * 보낸다. 규칙은 `apps/mobile/src/lib/device.ts` `decideWebRoute`.
 *
 * Next 가 그리는 페이지(소개·약관)에는 응답마다 새 nonce 로 CSP 를 건다 (`lib/csp.ts`). 요청 헤더에도
 * 같은 정책을 넣어야 Next.js 가 nonce 를 읽어 자기 스크립트에 붙인다.
 */
export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return apiCors(request);

  const decision = decideWebRoute(request.nextUrl.pathname);
  if (decision.type === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = decision.pathname;
    url.search = "";
    return NextResponse.redirect(url);
  }

  const nonce = createCspNonce();
  const policy = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === "development",
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

/**
 * 네이티브 앱(앱 번들, origin `capacitor://localhost`·`https://localhost`)의 `/api` 요청에 CORS 헤더를
 * 붙이고 preflight(OPTIONS) 에 답한다 (`lib/cors.ts`). 그 밖의 origin·같은 origin 요청은 그대로 넘긴다.
 */
function apiCors(request: NextRequest) {
  const preflight = request.method === "OPTIONS";
  const headers = corsHeaders(
    {
      origin: request.headers.get("origin"),
      requestedHeaders: request.headers.get("access-control-request-headers"),
    },
    preflight
  );
  if (!headers) return NextResponse.next();
  if (preflight) return new NextResponse(null, { status: 204, headers });
  const response = NextResponse.next();
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export const config = {
  // `/api` 는 CORS 만 본다 (`apiCors`). 화면 분기에서는 API, Next 내부 자산, 확장자가 있는 정적
  // 파일을 제외한다.
  matcher: ["/api/:path*", "/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
