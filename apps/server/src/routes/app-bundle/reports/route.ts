import { isAppBundleId, isAppBundleOutcome } from "@seedbook/domain/app-bundle";

const INSTALL_ID = /^[0-9a-zA-Z-]{8,64}$/;

/**
 * 기기가 보내는 OTA 번들 적용 결과 `{ bundleId, installId, outcome }` (`lib/native/live-update.ts`).
 * 저장하지 않고 서버 로그에 번들 id·결과만 한 줄 남긴다 — 계정·설치 번호·네트워크·IP 는 남기지 않는다.
 * 서버가 번들을 스스로 내리지 않는다 (문제 있는 번들은 운영자가 `bundle:local halt` 로 내린다).
 * 옛 앱(지원 빌드 1.0.0)이 계속 보내니 경로·본문 검사·응답 모양은 그대로 둔다. 보고 수는 `/api/*` 요청
 * 상한(`app.ts`)이 막는다. 앱은 답을 기다리지 않으니 늘 짧게 답한다.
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
  // bundleId·outcome 은 위에서 형식을 확인한 값이라 로그 줄을 깨지 못한다.
  console.info(`[app-bundle] report ${bundleId} ${outcome}`);
  return Response.json({ result: "recorded" });
}
