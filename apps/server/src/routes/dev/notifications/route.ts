import { db } from "@seedbook/database";
import { resolveUserId } from "@server/lib/auth-server";
import { addSampleNotice, addSampleNotifications } from "@server/push/notification-inbox";

/**
 * 개발 환경 전용 — 로그인한 사용자의 알림함에 예시 알림(자산 알림 종류마다 하나)을, 본문이 `{ kind: "notice" }`
 * 면 예시 공지(모든 사용자)를 넣는다. 알림은 서버 스케줄러가 장 마감 뒤에만, 공지는 운영 명령으로만 내므로 브라우저로
 * 알림함을 개발·QA 하려고 쓴다 (개발용 FAB "알림"). 프로덕션 빌드에선 404.
 */
const isDevEnv = process.env.NODE_ENV === "development";

export async function POST(request: Request): Promise<Response> {
  if (!isDevEnv) return new Response("Not Found", { status: 404 });
  const userId = await resolveUserId(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { kind?: unknown } | null;
  if (body?.kind === "notice") await addSampleNotice(db, new Date());
  else await addSampleNotifications(db, userId, new Date());
  return Response.json({ ok: true });
}
