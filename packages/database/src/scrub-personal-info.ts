import { sql } from "drizzle-orm";
import type { Database } from "./client";

export interface ScrubResult {
  /** OAuth 토큰을 지운 계정 연결 수. */
  accounts: number;
  /** 접속 IP·User-Agent 를 지운 세션 수. */
  sessions: number;
  /** User-Agent 를 지운 기기 자격 증명 수. */
  deviceCredentials: number;
}

/**
 * 이미 저장된 신상 정보를 지운다 (`anonymous-identity.ts` 의 원칙을 기존 행에 적용).
 *
 * - 사용자 이메일은 칸째 지웠다 (마이그레이션 0044). 이름·사진은 이 정리가 처음 돌 때 고정 값으로 바꿨다 —
 *   그 단계는 이미 고정 이메일인 사용자를 건너뛰어 멱등이었는데, 이메일 칸이 없어 더 가릴 수 없으므로 뺐다
 *   (다시 돌면 사용자가 정한 닉네임을 덮어쓴다).
 * - 계정 연결: OAuth access/refresh/id 토큰과 만료 시각을 null 로.
 * - 세션: 접속 IP·User-Agent 를 null 로. 기기 자격 증명: User-Agent 를 null 로.
 *
 * 멱등 — 여러 번 돌려도 같은 결과다. 한 트랜잭션으로 돈다.
 */
export async function scrubPersonalInfo(db: Database): Promise<ScrubResult> {
  return db.transaction(async (tx) => {
    const accounts = await tx.execute(sql`
      UPDATE "seedbook"."account"
      SET "accessToken" = NULL,
          "refreshToken" = NULL,
          "idToken" = NULL,
          "accessTokenExpiresAt" = NULL,
          "refreshTokenExpiresAt" = NULL
      WHERE "accessToken" IS NOT NULL
         OR "refreshToken" IS NOT NULL
         OR "idToken" IS NOT NULL
         OR "accessTokenExpiresAt" IS NOT NULL
         OR "refreshTokenExpiresAt" IS NOT NULL
    `);

    const sessions = await tx.execute(sql`
      UPDATE "seedbook"."session"
      SET "ipAddress" = NULL, "userAgent" = NULL
      WHERE "ipAddress" IS NOT NULL OR "userAgent" IS NOT NULL
    `);

    const deviceCredentials = await tx.execute(sql`
      UPDATE "seedbook"."device_credential"
      SET "userAgent" = NULL
      WHERE "userAgent" IS NOT NULL
    `);

    return {
      accounts: accounts.count,
      sessions: sessions.count,
      deviceCredentials: deviceCredentials.count,
    };
  });
}
