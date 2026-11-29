import { db } from "@seedbook/database";
import { parseNotificationSettings } from "@seedbook/domain/notifications";
import { resolveUserId } from "@web/lib/auth-server";
import {
  readNotificationSettingsOf,
  writeNotificationSettings,
} from "@web/server/push/notification-settings";

/**
 * 계정 알림 설정 (`@seedbook/domain/notifications`). GET 은 `{ settings, saved }` — 저장한 적이 없으면 기본값과
 * `saved: false`. PUT 은 설정 전체를 받아 바꾼다. 저장소 모드와 상관없이 계정에 둔다.
 */

function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();
  return Response.json(await readNotificationSettingsOf(db, userId));
}

export async function PUT(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid json" }, { status: 400 });
  }
  const settings = parseNotificationSettings(body);
  if (!settings) return Response.json({ error: "invalid settings" }, { status: 400 });

  await writeNotificationSettings(db, userId, settings, new Date());
  return Response.json({ ok: true });
}
