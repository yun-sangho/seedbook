import { db } from "@seedbook/database";
import { resolveUserId } from "@web/lib/auth-server";
import { addSampleNotifications } from "@web/server/push/notification-inbox";

/**
 * 개발 환경 전용 — 로그인한 사용자의 알림함에 예시 알림(종류마다 하나)을 넣는다. 알림은 stock-crawler 가 장 마감
 * 뒤에만 보내므로, 브라우저로 알림함을 개발·QA 하려고 쓴다 (설정 메뉴 "개발용" 카드). 프로덕션 빌드에선 404.
 */
const isDevEnv = process.env.NODE_ENV === "development";

export async function POST(request: Request): Promise<Response> {
  if (!isDevEnv) return new Response("Not Found", { status: 404 });
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  await addSampleNotifications(db, userId, new Date());
  return Response.json({ ok: true });
}
