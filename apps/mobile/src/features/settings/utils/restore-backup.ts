import {
  type BackupRecord,
  parseBackupFile,
  planImport,
  recordsToSections,
  sectionsToRecords,
} from "@mobile/lib/sync/v2/backup";
import type { RecordChange } from "@mobile/lib/sync/v2/changes";
import { type RecordMap, SYNCED_TYPES } from "@mobile/lib/sync/v2/records";
import { recordTypesAt } from "@seedbook/domain";
import { backupAccountTag } from "@seedbook/domain/backup-ids";
import type { StorageMode } from "@seedbook/domain/storage-mode";
import { type BackupSections, reassignIds } from "./reassign-ids";

/**
 * 백업 불러오기 (설계 §5.6). `.seedbook` 을 연 내용(`seedbook-backup` JSON)을 기기 레코드 변경으로 바꾼다 — 저장
 * (·cloud 모드 outbox)은 레코드 계층이 한다. 파일 버전이 아는 레코드 타입의 지금 데이터를 파일의 항목으로 바꾼다.
 *
 * 파일 버전이 앱보다 높으면 받지 않는다. 같은 계정이면 레코드를 그대로 쓴다 (앱이 모르는 필드도 남는다). 다른
 * 계정이면 id 를 이 계정의 것으로 바꾼다 (store 모양으로 묶어 `reassignIds`).
 *
 * cloud 모드에서는 시작하지 않는다 — 파일 내용으로 덮어쓴 것이 서버·다른 기기의 데이터와 섞여 꼬일 수 있다. 이
 * 기기에만 저장(local)으로 바꾼 뒤 가져온다.
 */

export interface BackupImport {
  records: BackupRecord[];
  /** 바꿀 레코드 타입. */
  types: string[];
}

export type PreparedImport =
  | { ok: true; plan: BackupImport }
  | { ok: false; reason: "invalid" | "too_new" | "cloud_mode" };

export async function prepareBackupImport(
  raw: unknown,
  context: { userId: string; current: RecordMap; storageMode: StorageMode }
): Promise<PreparedImport> {
  if (context.storageMode === "cloud") return { ok: false, reason: "cloud_mode" };
  const file = parseBackupFile(raw);
  if (file.kind === "invalid") return { ok: false, reason: "invalid" };
  if (file.kind === "too_new") return { ok: false, reason: "too_new" };

  if (file.accountTag === (await backupAccountTag(context.userId))) {
    // 파일 버전에 없던 타입은 파일이 모르는 것이라 그대로 둔다.
    const known = new Set<string>(recordTypesAt(file.schemaVersion));
    const types = SYNCED_TYPES.filter((type) => known.has(type));
    return { ok: true, plan: { records: file.records, types } };
  }
  // 다른 계정의 백업 — store 모양으로 묶어 id 를 바꾼다.
  const sections = recordsToSections(file.records) as unknown as BackupSections;
  const { data } = await reassignIds(sections, context.userId);
  const { records, types } = sectionsToRecords(
    { investments: [], portfolios: [], rebalancingSessions: [], ...data },
    context.current
  );
  return { ok: true, plan: { records, types } };
}

/** 불러오기 → 기기 레코드 변경. */
export function planBackupImport(plan: BackupImport, current: RecordMap): RecordChange[] {
  return planImport(plan.records, plan.types, current);
}
