import { db } from "@seedbook/database";
import { isAppBundleId, isAppBundleOutcome } from "@seedbook/domain/app-bundle";
import { recordBundleReport } from "@server/app-bundles/app-bundles";
import { reportReporter, reportSource } from "@server/app-bundles/report-source";
import { resolveSessionUserId } from "@server/lib/auth-server";

const INSTALL_ID = /^[0-9a-zA-Z-]{8,64}$/;

/**
 * 기기가 보내는 OTA 번들 적용 결과 `{ bundleId, installId, outcome }` (`lib/native/live-update.ts`).
 * 로그인과 상관없이 받지만 (로그아웃한 기기도 보낸다), 자동 중단(`recordBundleReport`)은 로그인 세션
 * (앱은 `apiFetch` 가 bearer 를 붙인다)이 붙은 보고만 사용자당 하나로 센다. 세션 없는 보고는
 * 기록만 한다. 보고가 온 네트워크(`reportSource`)마다 보고 수를
 * 제한하고, 자동 중단은 여러 네트워크에서 실패가 와야 한다. 앱은 답을 기다리지 않으니 늘 짧게 답한다.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const { bundleId, installId, outcome } = body as Record<string, unknown>;
  if (
    !isAppBundleId(bundleId) ||
    typeof installId !== "string" ||
    !INSTALL_ID.test(installId) ||
    !isAppBundleOutcome(outcome)
  ) {
    return Response.json({ error: "bad request" }, { status: 400 });
  }
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  const source = reportSource(request, secret);
  const userId = await resolveSessionUserId(request);
  const reporter = userId ? reportReporter(userId, secret) : null;
  const result = await recordBundleReport(db, { bundleId, installId, outcome, source, reporter });
  if (result === "halted") console.warn(`[app-bundle] ${bundleId} 를 자동으로 내렸다 (${outcome})`);
  return Response.json({ result });
}
