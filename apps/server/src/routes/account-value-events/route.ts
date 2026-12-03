import { db } from "@seedbook/database";
import { parseValueEventPayloads } from "@seedbook/domain/v1/account-value-event-record";
import {
  listValueEvents,
  MAX_VALUE_EVENTS_PER_REQUEST,
  saveValueEvents,
} from "@server/account-snapshots/value-events";
import { resolveUserId } from "@server/lib/auth-server";

/**
 * 계좌 금액을 바꾼 사용자 행동 기록 (변경 이벤트, `account_value_event`). 저장소 모드를 바꿀 때 기기와 서버 사이에서
 * 옮긴다 — cloud 모드에서는 서버가 동기화 push 에서 직접 쌓는다.
 *
 * - `GET` — `{ events }`: 이 사용자의 이벤트 전부, 일어난 순 (cloud → local 때 기기 이벤트와 합친다).
 * - `POST { events }` — 기기 이벤트를 넣는다 (local → cloud). 같은 id 는 한 번만. `{ saved }`.
 */

function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();
  return Response.json({ events: await listValueEvents(db, userId) });
}

export async function POST(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const payloads = (body as { events?: unknown } | null)?.events;
  const events = parseValueEventPayloads(payloads);
  if (events === null || (payloads as unknown[]).length > MAX_VALUE_EVENTS_PER_REQUEST) {
    return Response.json({ error: "Invalid events" }, { status: 400 });
  }
  return Response.json({ saved: await saveValueEvents(db, userId, events) });
}
