import { app } from "@server/app";

/**
 * `/api/*` 는 모두 Hono 서버(apps/server, `src/app.ts`)가 답한다. CORS·인증·라우트는 그쪽에 있다 —
 * Next 는 요청을 그대로 넘기기만 한다.
 */
function handle(request: Request): Response | Promise<Response> {
  return app.fetch(request);
}

export const GET = handle;
export const HEAD = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
