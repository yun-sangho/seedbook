import { db } from "@seedbook/database";
import { INBOX_BEFORE_PARAM, parseInboxCursor } from "@seedbook/domain/notifications";
import { resolveUserId } from "@server/lib/auth-server";
import { listNotificationInbox } from "@server/push/notification-inbox";

/**
 * 알림함 (`@seedbook/domain/notifications` `NotificationInbox`) — 이 계정의 최근 알림과 읽지 않은 수. 공지는
 * `?include=notice` 일 때만 (공지를 모르는 옛 앱은 자산 알림만). 다음 쪽은 `?before=<커서>` (`inboxCursor`,
 * 응답의 `hasMore` 가 있다고 할 때). 읽음 표시는 `POST /api/me/notifications/read`, 지우기는 `…/hide`.
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const rawBefore = params.get(INBOX_BEFORE_PARAM);
  const before = rawBefore === null ? undefined : parseInboxCursor(rawBefore);
  if (before === null) return Response.json({ error: "invalid cursor" }, { status: 400 });
  return Response.json(
    await listNotificationInbox(db, userId, {
      includeNotices: params.getAll("include").includes("notice"),
      before,
    })
  );
}
