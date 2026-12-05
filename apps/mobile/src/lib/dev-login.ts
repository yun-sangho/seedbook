import { apiFetch } from "@mobile/lib/api-client";
import { type DevDeviceState, savePendingDevDeviceState } from "@mobile/lib/dev-device-state";
import { flushDeviceStorage } from "@mobile/lib/device-storage";
import { noteSignedInForAppLock } from "@mobile/lib/native/app-lock";
import { pendingSignOut } from "@mobile/lib/pending-sign-out";

/** 로그인 화면의 빠른 로그인이 들어가는 시나리오 (`apps/server/src/dev-scenarios` 의 기본). 다른 시나리오는 개발용 FAB 에서 고른다. */
export const DEV_DEFAULT_SCENARIO = "dev";

/**
 * 개발용 빠른 로그인 (dev 빌드만 — 서버 `POST /api/auth/dev-login` 은 운영에서 404). 고른 시나리오를 서버가 처음
 * 상태로 되돌린 뒤 그 사용자로 세션을 준다. 로그인 화면과 개발용 FAB(`components/dev-tools/`)가 같이 쓴다.
 * 성공하면 `returnPath` 로 새로 연다 (계정이 바뀌므로 앱 전체를 다시 띄운다).
 */
export async function signInToDevScenario(scenario: string, returnPath: string): Promise<boolean> {
  void pendingSignOut.clear().catch(() => undefined);
  const response = await apiFetch("/api/auth/dev-login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scenario }),
  }).catch(() => null);
  if (!response?.ok) return false;
  // 기기에만 두는 시나리오 상태(식물 시듦의 이탈 시작일) — 새로 연 뒤 개발용 FAB 이 이 기기에 쓴다.
  const body = (await response.json().catch(() => null)) as { device?: DevDeviceState } | null;
  if (body?.device) {
    savePendingDevDeviceState(body.device);
    await flushDeviceStorage();
  }
  noteSignedInForAppLock();
  window.location.href = returnPath;
  return true;
}

/** `dev-<시나리오>-<8자리>` (예전 dev 사용자는 `dev-user-v1`) → 시나리오 이름. 시나리오 사용자가 아니면 null. */
export function scenarioOfUserId(userId: string): string | null {
  if (userId === "dev-user-v1") return "dev";
  const match = /^dev-(.+)-[0-9a-f]{8}$/.exec(userId);
  return match?.[1] ?? null;
}
