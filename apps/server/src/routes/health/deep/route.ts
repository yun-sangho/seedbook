import { checkDeepHealth, memoizeDeepHealth } from "@server/health/deep-health";
import { serverVersion } from "@server/server-version";

const deepHealth = memoizeDeepHealth(() => checkDeepHealth({ version: serverVersion() }));

/**
 * 업타임 감시용 — DB 가 답하는지·마지막 장 마감 작업 (`health/deep-health.ts`). 인증 없음.
 * 결과는 `DEEP_HEALTH_TTL_MS` 동안 다시 쓴다.
 */
export async function GET() {
  const { status, body } = await deepHealth();
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
