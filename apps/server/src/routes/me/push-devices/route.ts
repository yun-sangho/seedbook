import { db } from "@seedbook/database";
import { resolveUserSession } from "@server/lib/auth-server";
import {
  parsePushDeviceInput,
  registerPushDevice,
  unregisterPushDevice,
} from "@server/push/push-devices";

/**
 * 푸시 알림을 받을 기기 (네이티브 앱). PUT 은 이 세션으로 기기 토큰과 켠 종류를 등록하고(같은 토큰이면
 * 바꾼다 — 다른 계정의 토큰은 그 세션이 끝났을 때만), DELETE 는 이 사용자의 그 토큰을 지운다. 세션이 끝나면
 * 등록도 함께 지워진다. 다른 계정에 남겨 둔 경우도 같은 성공 응답이다 (앱이 다시 보내지 않게).
 */

function unauthorized() {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export async function PUT(request: Request): Promise<Response> {
  const owner = await resolveUserSession(request);
  if (!owner) return unauthorized();

  const input = parsePushDeviceInput(await readBody(request));
  if (typeof input === "string") return Response.json({ error: input }, { status: 400 });

  const result = await registerPushDevice(db, owner, input, new Date());
  if (result === "kept") {
    // 토큰·계정은 남기지 않고 건수만 센다.
    console.warn("[push-devices] 다른 계정의 세션이 살아 있어 등록을 바꾸지 않음: 1건");
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request): Promise<Response> {
  const owner = await resolveUserSession(request);
  if (!owner) return unauthorized();

  const body = (await readBody(request)) as { token?: unknown } | undefined;
  if (typeof body?.token !== "string" || body.token.length === 0) {
    return Response.json({ error: "invalid token" }, { status: 400 });
  }
  await unregisterPushDevice(db, owner.userId, body.token);
  return Response.json({ ok: true });
}
