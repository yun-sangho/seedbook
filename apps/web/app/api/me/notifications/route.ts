import { db } from "@seedbook/database";
import { resolveUserId } from "@web/lib/auth-server";
import { listNotificationInbox } from "@web/server/push/notification-inbox";

/**
 * 알림함 (`@seedbook/domain/notifications` `NotificationInbox`) — 이 계정에 보낸 최근 알림과 읽지 않은 수.
 * 읽음 표시는 `POST /api/me/notifications/read`.
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await listNotificationInbox(db, userId));
}
