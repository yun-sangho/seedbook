import { type Database, schema } from "@seedbook/database";
import { isPushDeviceKind, type PushDeviceKind } from "@seedbook/domain/notifications";
import { and, eq, gt, notExists, or, sql } from "drizzle-orm";

/**
 * 푸시 알림을 받을 기기 등록 (`/api/me/push-devices`). 앱이 로그인한 세션으로 등록하고, 그 세션이 끝나면
 * (로그아웃·탈퇴로 세션 행이 지워지면) 행도 지워진다 (`push_device.sessionId` → session cascade). 같은 토큰은
 * 기기 하나라, 같은 기기에서 계정을 바꾸면 새 계정으로 옮긴다 — 단 옛 행의 세션이 끝났을 때(지워졌거나
 * 만료됐을 때)만. 옛 세션이 살아 있으면 다른 계정의 등록은 행을 바꾸지 않는다.
 */

export const PUSH_PLATFORMS = ["ios", "android"] as const;
export const PUSH_ENVIRONMENTS = ["production", "sandbox"] as const;
/** 알림을 보낼 수 있는 앱 (APNs topic). */
export const PUSH_APP_IDS = ["ing.boogie.seedbook", "ing.boogie.seedbook.dev"] as const;

export interface PushDeviceInput {
  token: string;
  platform: (typeof PUSH_PLATFORMS)[number];
  appId: (typeof PUSH_APP_IDS)[number];
  environment: (typeof PUSH_ENVIRONMENTS)[number];
  kinds: PushDeviceKind[];
}

const TOKEN_PATTERN = /^[A-Za-z0-9:_-]{16,512}$/;

const oneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  (list as readonly unknown[]).includes(value);

/** 요청 본문을 읽는다. 잘못됐으면 오류 문구. */
export function parsePushDeviceInput(body: unknown): PushDeviceInput | string {
  const raw = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (typeof raw.token !== "string" || !TOKEN_PATTERN.test(raw.token)) return "invalid token";
  if (!oneOf(PUSH_PLATFORMS, raw.platform)) return "invalid platform";
  if (!oneOf(PUSH_APP_IDS, raw.appId)) return "invalid appId";
  if (!oneOf(PUSH_ENVIRONMENTS, raw.environment)) return "invalid environment";
  if (!Array.isArray(raw.kinds) || !raw.kinds.every(isPushDeviceKind)) {
    return "invalid kinds";
  }
  return {
    token: raw.token,
    platform: raw.platform,
    appId: raw.appId,
    environment: raw.environment,
    kinds: [...new Set(raw.kinds)],
  };
}

/** `registered`: 이 세션으로 등록·갱신했다. `kept`: 토큰이 세션이 살아 있는 다른 계정에 있어 그대로 뒀다. */
export type RegisterPushDeviceResult = "registered" | "kept";

export async function registerPushDevice(
  db: Database,
  owner: { userId: string; sessionId: string },
  input: PushDeviceInput,
  now: Date
): Promise<RegisterPushDeviceResult> {
  const d = schema.pushDevice;
  const s = schema.session;
  const values = { ...owner, ...input, updatedAt: now };
  const written = await db
    .insert(d)
    .values({ ...values, createdAt: now })
    .onConflictDoUpdate({
      target: d.token,
      set: {
        userId: sql`excluded."userId"`,
        sessionId: sql`excluded."sessionId"`,
        platform: sql`excluded."platform"`,
        appId: sql`excluded."appId"`,
        environment: sql`excluded."environment"`,
        kinds: sql`excluded."kinds"`,
        updatedAt: now,
      },
      // 같은 계정이면 늘 갱신하고, 다른 계정이면 지금 행의 세션이 끝났을 때만 옮긴다.
      setWhere: or(
        eq(d.userId, owner.userId),
        notExists(
          db
            .select({ id: s.id })
            .from(s)
            .where(and(eq(s.id, d.sessionId), gt(s.expiresAt, now)))
        )
      ),
    })
    .returning({ token: d.token });
  return written.length > 0 ? "registered" : "kept";
}

/** 이 사용자의 기기 토큰을 지운다 (알림 끄기·로그아웃 직전). 다른 사용자의 토큰은 건드리지 않는다. */
export async function unregisterPushDevice(
  db: Database,
  userId: string,
  token: string
): Promise<void> {
  const d = schema.pushDevice;
  await db.delete(d).where(and(eq(d.token, token), eq(d.userId, userId)));
}
