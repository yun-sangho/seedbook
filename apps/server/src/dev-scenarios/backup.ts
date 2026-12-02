// 서버 코드는 앱 코드(@mobile/*)를 쓰지 않는다 (biome.json noRestrictedImports). 이 파일만 예외다: 백업 파일 모양을
// 앱 동기화 모듈(lib/sync/v2/backup·records)과 똑같이 만들어야 하는데, 그 모듈을 @seedbook/domain 으로 옮기는 일은
// 동기화 코드 작업과 겹쳐 후속으로 미뤘다. dev 명령(`pnpm db:seed:backup`, scripts/dev-scenarios.ts)만 쓰고
// 운영 서버 묶음(src/main.ts·src/cli.ts)에는 들어가지 않는다 — 운영 코드에서 이 파일을 import 하면 서버 빌드가
// 실패한다 (vite.build.config.ts 에 @mobile 별칭이 없다).
import { buildRecordBackup, type RecordBackup } from "@mobile/lib/sync/v2/backup";
import { isSortable, type RecordMap, recordKey } from "@mobile/lib/sync/v2/records";
import type { Database } from "@seedbook/database";
import { sortKeysAfter } from "@seedbook/domain";
import { backupAccountTag } from "@seedbook/domain/backup-ids";
import type { ScenarioRecord } from "./builder";
import { findScenario } from "./scenarios";
import { buildScenario, ensureScenario } from "./seed";

/**
 * 시나리오의 레코드를 백업 파일(설정 > 데이터 내보내기와 같은 모양, `buildRecordBackup`)로 만든다. local 모드의
 * 데이터는 기기에 있어 서버 시드로 채울 수 없으므로, 이 파일을 설정 > 데이터 가져오기로 넣는다. 같은 시나리오
 * 사용자로 내보낸 것으로 표시해(`accountTag`) 가져올 때 id 를 그대로 쓴다.
 */
export async function scenarioBackup(
  db: Database,
  name: string,
  now = new Date()
): Promise<RecordBackup> {
  const scenario = findScenario(name);
  if (!scenario) throw new Error(`[dev-scenarios] 모르는 시나리오: ${name}`);
  const { userId } = await ensureScenario(db, name, now);
  const { records } = await buildScenario(db, scenario, userId, now);
  const sortKeys = listOrder(records);
  const map: RecordMap = new Map(
    records.map((r) => [recordKey(r.type, r.id), { ...r, sortKey: sortKeys.get(r) ?? null }])
  );
  return buildRecordBackup(map, await backupAccountTag(userId), now);
}

/** 정렬하는 레코드의 목록 순서 — 형제(같은 타입·부모) 안에서 시나리오가 넣은 순서. 서버는 쓸 때 매긴다. */
function listOrder(records: ScenarioRecord[]): Map<ScenarioRecord, string> {
  const groups = new Map<string, ScenarioRecord[]>();
  for (const record of records) {
    if (!isSortable(record.type)) continue;
    const key = `${record.type}:${record.parentId ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), record]);
  }
  const order = new Map<ScenarioRecord, string>();
  for (const siblings of groups.values()) {
    const keys = sortKeysAfter(null, siblings.length);
    siblings.forEach((record, i) => order.set(record, keys[i] as string));
  }
  return order;
}
