import { isNativeAppUserAgent } from "@mobile/lib/device";
import { isCopyPreview } from "./session-token";

/**
 * 개발용 알림 흉내 — 개발은 브라우저로 하므로, 앱 dev 서버의 브라우저를 "알림을 받을 수 있는 앱" 처럼 보이게 한다.
 * 알림 벨·설정 메뉴 "알림"·알림 안내·알림 설정 화면을 브라우저로 개발·QA 하려고 (기기 SQLite 의 `wantsDevSqlite` 와
 * 같은 방식: dev 서버에서 기본으로 켜고, 쿠키로 바꾸고, 프로덕션 빌드에서는 쿠키와 상관없이 끈다).
 *
 * 상태는 쿠키 `seedbook.devNotifications` 하나다 — 개발용 FAB(`components/dev-tools/dev-fab.tsx`)에서 바꾼다.
 * - `prompt` (기본): 막 설치한 앱처럼 권한을 아직 정하지 않았다. 시스템 팝업 대신 바로 허용된다 (`granted` 로 바뀐다).
 * - `granted` / `denied`: 허용함 / 휴대폰에서 막음.
 * - `off`: 흉내 내지 않는다 (운영 브라우저와 같다).
 *
 * 화면은 이 파일을 직접 쓰지 않는다 — `lib/native/notifications.ts` 가 플러그인이 없을 때 이 상태로 답하고, 알림 UI 를
 * 보일지는 `notificationsSupported` 로 정한다. 원격 푸시 등록은 흉내 내지 않는다 (알림은 오지 않는다).
 */

export type DevNotificationState = "prompt" | "granted" | "denied" | "off";

const COOKIE_NAME = "seedbook.devNotifications";
const STATES: readonly DevNotificationState[] = ["prompt", "granted", "denied", "off"];
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function devNotificationState({
  cookie,
  nodeEnv,
}: {
  cookie: string;
  nodeEnv: string;
}): DevNotificationState {
  if (nodeEnv === "production") return "off";
  const value = cookie
    .split(/;\s*/)
    .find((entry) => entry.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1);
  if (value !== undefined) {
    return (STATES as readonly string[]).includes(value)
      ? (value as DevNotificationState)
      : "prompt";
  }
  return nodeEnv === "development" ? "prompt" : "off";
}

/** 이 브라우저의 알림 흉내 상태. */
export function currentDevNotificationState(): DevNotificationState {
  if (typeof document === "undefined") return "off";
  // 문구 검수 앱의 미리보기는 알림을 이미 허용한 앱처럼 보인다 (권한을 묻는 화면이 미리보기를 가리지 않게).
  if (isCopyPreview()) return "granted";
  return devNotificationState({ cookie: document.cookie, nodeEnv: process.env.NODE_ENV ?? "" });
}

export function setDevNotificationState(state: DevNotificationState): void {
  // biome-ignore lint/suspicious/noDocumentCookie: 개발용 흉내 상태 — 다른 개발용 스위치(`seedbook.deviceDb`)처럼 쿠키에 둔다.
  document.cookie = `${COOKIE_NAME}=${state}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

/**
 * 알림을 받을 수 있는 곳인지 — 네이티브 앱이거나, dev 서버 브라우저의 알림 흉내. 알림 벨·설정 메뉴 "알림"·알림
 * 안내가 이것으로 보일지 정한다.
 */
export function notificationsSupported(userAgent: string | undefined): boolean {
  return isNativeAppUserAgent(userAgent) || currentDevNotificationState() !== "off";
}
