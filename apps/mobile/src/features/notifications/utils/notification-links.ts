import { APP_HOME } from "@seedbook/domain/app-routes";

/**
 * 알림이 여는 화면 — 알림 설정 화면 경로와, 알림을 눌렀을 때 갈 곳을 여기 한 곳에 둔다. 앱 경로가 바뀌면
 * 이 파일만 고친다 (경로 규칙은 `lib/device.ts`).
 */

/** 알림함 경로 (`app/_stack/stackflow.ts` 의 `NotificationInbox`, 루트 탭 앱바의 알림 벨). */
export const NOTIFICATION_INBOX_PATH = `${APP_HOME}/notifications`;

/** 알림 지우기 경로 (`NotificationInboxDelete`, 알림함 앱바의 휴지통). */
export const NOTIFICATION_INBOX_DELETE_PATH = `${NOTIFICATION_INBOX_PATH}/delete`;

/** 설정 → 알림 화면 경로 (`app/_stack/stackflow.ts` 의 `Notifications`). */
export const NOTIFICATION_SETTINGS_PATH = "/settings/notifications";

/** 알림 설정 → 포트폴리오 → 알림 기준 화면 경로 (`NotificationDriftSettings`). */
export const NOTIFICATION_DRIFT_SETTINGS_PATH = `${NOTIFICATION_SETTINGS_PATH}/drift`;

/** 알림에 실린 값 (`@seedbook/domain/notifications` `NotificationData`). */
export interface NotificationTapData {
  kind?: string;
  portfolioId?: string;
  rebalancingId?: string;
  noticeId?: string;
}

export type NotificationTarget =
  | { path: string; tab: "home" | "rebalancing" }
  | { path: string; tab: "home"; screen: "NotificationInbox" }
  | { path: string; tab: "portfolios"; screen: "PortfolioDetail"; id: string }
  | { path: string; tab: "rebalancing"; screen: "RebalancingSession"; id: string };

const HOME: NotificationTarget = { path: APP_HOME, tab: "home" };
const REBALANCING: NotificationTarget = { path: "/rebalancing", tab: "rebalancing" };

/**
 * 알림 → 눌렀을 때 열 화면. 비중 이탈은 그 포트폴리오 상세, 리밸런싱은 그 리밸런싱 진행 화면, 공지는 알림함(본문
 * 전체와 링크가 거기 있다), 목표 도달·여러 개를 묶은 알림·모르는 값은 홈(정원). `exists` 가 그 포트폴리오·리밸런싱이 이 기기에 없다고 하면(지워짐) 홈·리밸런싱
 * 탭으로.
 */
export function notificationTarget(
  data: NotificationTapData,
  exists: { portfolio: (id: string) => boolean; rebalancing: (id: string) => boolean }
): NotificationTarget {
  if (data.kind === "notice") {
    return { path: NOTIFICATION_INBOX_PATH, tab: "home", screen: "NotificationInbox" };
  }
  if (data.kind === "drift" && data.portfolioId) {
    const id = data.portfolioId;
    if (!exists.portfolio(id)) return HOME;
    return { path: `/portfolios/${id}`, tab: "portfolios", screen: "PortfolioDetail", id };
  }
  if (data.kind === "rebalancing") {
    const id = data.rebalancingId;
    if (!id || !exists.rebalancing(id)) return REBALANCING;
    return {
      path: `/rebalancing/sessions/${id}`,
      tab: "rebalancing",
      screen: "RebalancingSession",
      id,
    };
  }
  return HOME;
}
