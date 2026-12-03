/**
 * dev 사용자 시나리오 명령 (`server/dev-scenarios/`). 루트에서 슬롯 DB 를 골라 부른다 (`scripts/worktree.mjs`):
 *
 *   pnpm db:seed:scenarios            없는 시나리오 사용자를 만든다 (있으면 그대로) — `pnpm dev` 가 시작할 때도 부른다
 *   pnpm db:seed:reset [이름…]        시나리오를 처음 상태로 (이름이 없으면 모두)
 *   pnpm db:seed:backup <이름> [파일]  시나리오 레코드를 백업 파일 `.seedbook` 으로 (local 모드 → 설정 > 데이터 가져오기)
 *   pnpm db:seed:list                 시나리오 목록
 *
 * 로컬 dev·테스트 DB 에서만 돈다 (`guard.ts`).
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { db } from "@seedbook/database";
import { scenarioBackupFile, scenarioBackupFileName } from "@server/dev-scenarios/backup";
import { assertDevDatabase } from "@server/dev-scenarios/guard";
import { DEV_SCENARIOS, findScenario } from "@server/dev-scenarios/scenarios";
import { ensureScenario, resetScenario } from "@server/dev-scenarios/seed";

function namesOrAll(names: string[]): string[] {
  const unknown = names.filter((name) => !findScenario(name));
  if (unknown.length > 0) {
    throw new Error(
      `모르는 시나리오: ${unknown.join(", ")} (있는 것: ${DEV_SCENARIOS.map((s) => s.name).join(", ")})`
    );
  }
  return names.length > 0 ? names : DEV_SCENARIOS.map((s) => s.name);
}

function list() {
  for (const s of DEV_SCENARIOS) {
    console.log(`  ${s.name.padEnd(14)} ${s.label} — ${s.description}`);
  }
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (command === "list") return list();

  assertDevDatabase(process.env);
  if (command === "ensure") {
    const names = namesOrAll(args);
    for (const name of names) await ensureScenario(db, name);
    console.log(`[dev-scenarios] 시나리오 사용자 ${names.length}명 준비됨 (${names.join(", ")})`);
    return;
  }
  if (command === "reset") {
    for (const name of namesOrAll(args)) {
      const user = await resetScenario(db, name);
      console.log(`[dev-scenarios] ${name}: 처음 상태로 되돌렸다 (사용자 ${user.userId})`);
    }
    console.log("  로그인한 브라우저는 새로고침하면 새 상태로 열린다 (세션은 그대로).");
    return;
  }
  if (command === "backup") {
    const [name, file] = args;
    if (!name) throw new Error("backup <시나리오> [파일]");
    const scenario = namesOrAll([name])[0] as string;
    const { bytes, recordCount } = await scenarioBackupFile(db, scenario);
    // pnpm 이 스크립트를 패키지 폴더에서 돌리므로, 상대 경로는 명령을 친 곳 기준.
    const out = resolve(
      process.env.INIT_CWD ?? process.cwd(),
      file ?? scenarioBackupFileName(scenario)
    );
    writeFileSync(out, bytes);
    console.log(`[dev-scenarios] ${name}: 레코드 ${recordCount}개를 ${out} 에 썼다`);
    console.log(
      `  ${name} 로 빠른 로그인 → 설정 > 데이터 가져오기 로 넣는다 (같은 계정의 백업이라 id 를 그대로 쓴다).`
    );
    return;
  }
  throw new Error("usage: dev-scenarios <ensure|reset|backup|list> [이름…]");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
