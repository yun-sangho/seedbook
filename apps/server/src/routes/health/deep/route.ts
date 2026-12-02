import { checkDeepHealth } from "@server/health/deep-health";
import { serverVersion } from "@server/server-version";

/** 업타임 감시용 — DB 가 답하는지·마지막 장 마감 작업 (`health/deep-health.ts`). 인증 없음. */
export async function GET() {
  const { status, body } = await checkDeepHealth({ version: serverVersion() });
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
