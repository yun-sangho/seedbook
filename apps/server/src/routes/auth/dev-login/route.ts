import { createHmac } from "node:crypto";
import { db } from "@seedbook/database";
import { devDatabaseProblem } from "@server/dev-scenarios/guard";
import { DEFAULT_SCENARIO, DEV_SCENARIOS, findScenario } from "@server/dev-scenarios/scenarios";
import { resetScenario, type ScenarioDeviceState } from "@server/dev-scenarios/seed";

/**
 * 개발 환경 전용 카카오 우회 로그인 엔드포인트.
 *
 * Better Auth API 는 타지 않는다. 고른 dev 시나리오(`server/dev-scenarios/`, 기본 `dev`)를 **처음 상태로 되돌려**
 * (`resetScenario` — 사용자를 지우고 시나리오대로 새로 만든다, 고정 토큰 세션 포함) 들어가고, Better Auth 가 검증
 * 가능한 포맷 (token.hmacBase64) 으로 서명한 쿠키를 내려준다. 시나리오를 고른다는 것은 그 상태로 보고 싶다는
 * 뜻이라 지난번에 바꾼 것은 남기지 않는다 (사용자 결정 2026-11-29). `GET` 은 고를 수 있는 시나리오 목록.
 *
 * 네이티브 앱(앱 번들, 다른 origin)은 쿠키를 쓰지 않으므로 better-auth `bearer()` 로그인처럼
 * `set-auth-token` 헤더로도 같은 서명 토큰을 준다 (앱이 `Authorization: Bearer` 로 보낸다).
 *
 * dev 서버만 붙인다 (`dev-routes.ts` — 운영 라우트 표에 없어 운영에서는 404). dev 에서도 로컬 dev DB 가 아니면
 * 거절한다 (`guard.ts`).
 */

/** Better Auth 쿠키 이름 (`${prefix}.${cookie_name}`, 기본 prefix "better-auth"). */
const SESSION_COOKIE_NAME = "better-auth.session_token";

// Better Auth 의 signCookieValue 와 동일한 값을 만든다:
//   1. HMAC-SHA256(token, secret) 을 base64 로 인코딩 (44자, 끝에 = 패딩 1개)
//   2. "token.signature" 형태로 합친 뒤
//   3. encodeURIComponent 로 감싼다 (Better Auth 파서가 % 를 보면 decode 한다)
//
// Node createHmac 의 base64 digest 는 브라우저 btoa 와 같은 표준 base64 라
// 바이트열이 동일하다.
function signToken(token: string, secret: string): string {
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  return encodeURIComponent(`${token}.${signature}`);
}

/** 본문 `{ scenario }` (없으면 기본 시나리오). */
async function chosenScenario(request: Request): Promise<string> {
  const body = (await request.json().catch(() => null)) as { scenario?: unknown } | null;
  return typeof body?.scenario === "string" ? body.scenario : DEFAULT_SCENARIO;
}

export async function GET(): Promise<Response> {
  return Response.json({
    scenarios: DEV_SCENARIOS.map(({ name, label, description }) => ({ name, label, description })),
  });
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    return new Response("BETTER_AUTH_SECRET is not set", { status: 500 });
  }
  const problem = devDatabaseProblem(process.env);
  if (problem) return new Response(`dev-login: ${problem}`, { status: 500 });

  const name = await chosenScenario(request);
  if (!findScenario(name)) {
    return new Response(`unknown scenario: ${name}`, { status: 400 });
  }

  let sessionToken: string;
  let device: ScenarioDeviceState;
  try {
    ({ sessionToken, device } = await resetScenario(db, name));
  } catch (error) {
    // 세션이 없으면 쿠키를 받아도 이후 요청이 401 이 되므로 쿠키를 내리지 않는다.
    console.error(`[dev-login] failed to ensure the ${name} scenario user`, error);
    return new Response("Failed to create the dev session. Is the dev database running?", {
      status: 500,
    });
  }

  const cookieValue = signToken(sessionToken, secret);
  const maxAgeSeconds = 60 * 60 * 24 * 365;

  const headers = new Headers();
  headers.append(
    "Set-Cookie",
    [
      `${SESSION_COOKIE_NAME}=${cookieValue}`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      `Max-Age=${maxAgeSeconds}`,
    ].join("; ")
  );
  headers.set("set-auth-token", decodeURIComponent(cookieValue));
  // 기기에만 두는 상태(식물 시듦의 이탈 시작일)는 앱이 받아 그 기기에 쓴다 (`lib/dev-login.ts`).
  return Response.json({ device }, { headers });
}
