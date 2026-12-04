import { db } from "@seedbook/database";
import { parseInboxKeys } from "@seedbook/domain/notifications";
import { resolveUserId } from "@server/lib/auth-server";
import { markNotificationsRead } from "@server/push/notification-inbox";

/** 알림함 읽음 표시. 본문은 `{ keys: string[] }` (그 알림들) 또는 `{ all: true }` (전부). */
export async function POST(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }
  const keys = parseInboxKeys(body);
  if (keys === null) return Response.json({ error: "invalid keys" }, { status: 400 });

  await markNotificationsRead(db, userId, keys, new Date());
  return Response.json({ ok: true });
}
