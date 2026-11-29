import { createHmac } from "node:crypto";
import { db } from "@seedbook/database";
import { devDatabaseProblem } from "@web/server/dev-scenarios/guard";
import { DEFAULT_SCENARIO, DEV_SCENARIOS, findScenario } from "@web/server/dev-scenarios/scenarios";
import { ensureScenario, resetScenario } from "@web/server/dev-scenarios/seed";

/**
 * 개발 환경 전용 카카오 우회 로그인 엔드포인트.
 *
 * Better Auth API 는 타지 않는다. 고른 dev 시나리오(`server/dev-scenarios/`, 기본 `dev`)의 사용자와 고정 토큰
 * 세션을 DB 에 보장한 뒤 (없으면 시나리오대로 만들고, 로그아웃하면 세션 행이 지워지므로 매번 되살린다), Better
 * Auth 가 검증 가능한 포맷 (token.hmacBase64) 으로 서명한 쿠키를 내려준다. `reset: true` 면 그 시나리오를 처음
 * 상태로 되돌린 뒤 (`resetScenario` — 사용자를 지우고 새로 만든다) 들어간다 — 첫 가입처럼 한 번 지나가면 다시
 * 볼 수 없는 상태를 로그인 화면에서 바로 다시 본다. `GET` 은 고를 수 있는 시나리오 목록.
 *
 * 네이티브 앱(앱 번들, 다른 origin)은 쿠키를 쓰지 않으므로 better-auth `bearer()` 로그인처럼
 * `set-auth-token` 헤더로도 같은 서명 토큰을 준다 (앱이 `Authorization: Bearer` 로 보낸다).
 *
 * 프로덕션 빌드에선 404 만 내려주고, dev 에서도 로컬 dev DB 가 아니면 거절한다 (`guard.ts`).
 */

const isDevEnv = process.env.NODE_ENV === "development";

/** Better Auth 쿠키 이름 (`${prefix}.${cookie_name}`, 기본 prefix "better-auth"). */
const SESSION_COOKIE_NAME = "better-auth.session_token";

const notFound = () => new Response("Not Found", { status: 404 });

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

/** 본문 `{ scenario, reset }` (시나리오가 없으면 기본 시나리오, `reset` 은 `true` 일 때만). */
async function chosenScenario(request: Request): Promise<{ name: string; reset: boolean }> {
  const body = (await request.json().catch(() => null)) as {
    scenario?: unknown;
    reset?: unknown;
  } | null;
  return {
    name: typeof body?.scenario === "string" ? body.scenario : DEFAULT_SCENARIO,
    reset: body?.reset === true,
  };
}

export async function GET(): Promise<Response> {
  if (!isDevEnv) return notFound();
  return Response.json({
    scenarios: DEV_SCENARIOS.map(({ name, label, description }) => ({ name, label, description })),
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isDevEnv) return notFound();

  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    return new Response("BETTER_AUTH_SECRET is not set", { status: 500 });
  }
  const problem = devDatabaseProblem(process.env);
  if (problem) return new Response(`dev-login: ${problem}`, { status: 500 });

  const { name, reset } = await chosenScenario(request);
  if (!findScenario(name)) {
    return new Response(`unknown scenario: ${name}`, { status: 400 });
  }

  let sessionToken: string;
  try {
    ({ sessionToken } = await (reset ? resetScenario(db, name) : ensureScenario(db, name)));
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
  return new Response(null, { status: 204, headers });
}
