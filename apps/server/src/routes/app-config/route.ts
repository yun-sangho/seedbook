import { APP_CONFIG } from "@server/lib/app-config";

/** 네이티브 앱 버전 정책 (`lib/app-config.ts`). 로그인 전에도 부른다 — 인증이 필요 없다. */
export function GET() {
  return Response.json(APP_CONFIG, { headers: { "cache-control": "no-store" } });
}
