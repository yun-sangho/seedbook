import { resolve } from "node:path";

/**
 * drizzle 마이그레이션 폴더 — `apps/server` 폴더 기준 `../../packages/database/migrations`. 레포와 운영 이미지
 * (`Dockerfile` 이 같은 자리에 복사한다)에서 같다. 서버 시작(`production.ts`)과 운영 명령(`cli.ts`)이 쓴다.
 */
export function migrationsFolder(serverRoot: string): string {
  return resolve(serverRoot, "../../packages/database/migrations");
}
