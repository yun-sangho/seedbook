// 백업 파일 모양을 앱 동기화 모듈(lib/sync/v2/backup·records)과 똑같이 만들려고 앱 코드(@mobile/*)를 그대로 쓴다 —
// dev 시나리오(`src/dev-scenarios/`)는 dev 전용이라 biome 의 서버 @mobile 금지에서 빠진다 (biome.json).
import { buildRecordBackup, type RecordBackup } from "@mobile/lib/sync/v2/backup";
import { isSortable, type RecordMap, recordKey } from "@mobile/lib/sync/v2/records";
import type { Database } from "@seedbook/database";
import { sortKeysAfter } from "@seedbook/domain";
import { BACKUP_FILE_EXTENSION, encodeBackupFile } from "@seedbook/domain/backup-file";
import { backupAccountTag } from "@seedbook/domain/backup-ids";
import type { ScenarioRecord } from "./builder";
import { findScenario } from "./scenarios";
import { buildScenario, ensureScenario } from "./seed";

/**
 * 시나리오의 레코드를 백업 내용(설정 > 데이터 내보내기와 같은 모양, `buildRecordBackup`)으로 만든다 — 파일은 `scenarioBackupFile`. local 모드의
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

/**
 * 시나리오 백업을 앱의 데이터 내보내기와 같은 `.seedbook` 파일 바이트로 (잠그지 않는다). 데이터 가져오기는
 * 이 형식만 받는다.
 */
export async function scenarioBackupFile(
  db: Database,
  name: string,
  now = new Date()
): Promise<{ bytes: Uint8Array; recordCount: number }> {
  const backup = await scenarioBackup(db, name, now);
  return { bytes: await encodeBackupFile(backup), recordCount: backup.records.length };
}

/** 기본 파일 이름 — 확장자는 앱이 여는 `.seedbook`. */
export function scenarioBackupFileName(name: string): string {
  return `seedbook-${name}-backup${BACKUP_FILE_EXTENSION}`;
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
