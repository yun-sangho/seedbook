import { db } from "@seedbook/database";
import { INBOX_LIMIT } from "@seedbook/domain/notifications";
import { resolveUserId } from "@web/lib/auth-server";
import { markNotificationsRead } from "@web/server/push/notification-inbox";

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
  const raw = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const keys = raw.all === true ? "all" : raw.keys;
  const valid =
    keys === "all" ||
    (Array.isArray(keys) &&
      keys.length <= INBOX_LIMIT &&
      keys.every((key) => typeof key === "string" && key.length > 0 && key.length <= 200));
  if (!valid) return Response.json({ error: "invalid keys" }, { status: 400 });

  await markNotificationsRead(db, userId, keys as string[] | "all", new Date());
  return Response.json({ ok: true });
}
