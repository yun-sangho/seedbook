import { db } from "@seedbook/database";
import { resolveUserId } from "@server/lib/auth-server";
import { listNotificationInbox } from "@server/push/notification-inbox";

/**
 * 알림함 (`@seedbook/domain/notifications` `NotificationInbox`) — 이 계정의 최근 알림과 읽지 않은 수. 공지는
 * `?include=notice` 일 때만 (공지를 모르는 옛 앱은 자산 알림만). 읽음 표시는 `POST /api/me/notifications/read`.
 */
export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const include = new URL(request.url).searchParams.getAll("include");
  return Response.json(
    await listNotificationInbox(db, userId, { includeNotices: include.includes("notice") })
  );
}
