import { SCHEMA_VERSION } from "@seedbook/domain";
import { upgradeRecords } from "@seedbook/domain/upgrade";
import { applyChangesToMap, planStoreChanges, type RecordChange } from "./changes";
import { type LocalRecord, type RecordMap, recordKey, SYNCED_TYPES } from "./records";
import {
  composeStore,
  decomposeStore,
  INVESTMENT_STORE,
  PORTFOLIO_STORE,
  REBALANCING_STORE,
  type RecordStoreKey,
  STORE_SHAPES,
} from "./store-records";

/**
 * 백업 내용 (설계 §5.6). 기기 레코드를 그대로 담는다 — 앱이 모르는 필드도 남는다.
 *
 *   { format: "seedbook-backup", schemaVersion, exportedAt, accountTag, records: [...] }
 *
 * 파일은 이 JSON 을 담은 `.seedbook` (`@seedbook/domain/backup-file` — 압축·체크섬·선택 암호화)이다.
 * 불러오기는 `MIN_BACKUP_SCHEMA` ≤ 파일 버전 ≤ 앱 버전일 때만 한다 (높으면 "앱을 업데이트한 뒤"). 낮으면 기기·서버와
 * 같은 `up` 단계(`@seedbook/domain/upgrade`)로 올린다. `.seedbook` 전의 `.json` 백업(레코드·store 모양)은 받지
 * 않는다 — 내보내기를 쓴 사용자가 없을 때 바꿨다 (사용자 결정 2026-12-02).
 */

export const BACKUP_FORMAT = "seedbook-backup";
/** `.seedbook` 을 처음 낸 스키마 버전 — 이보다 옛 백업 파일은 없다. 올리지 않는다. */
export const MIN_BACKUP_SCHEMA = 6;

export interface BackupRecord {
  type: string;
  id: string;
  parentId: string | null;
  sortKey: string | null;
  fields: Record<string, unknown>;
}

export interface RecordBackup {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  /** 내보낸 계정의 표시 (단방향 해시, `backupAccountTag`). */
  accountTag: string;
  records: BackupRecord[];
}

/** store 모양으로 묶은 레코드 (다른 계정의 백업 id 를 바꿀 때, `reassign-ids.ts`). */
export interface StoreSections {
  investments: unknown[];
  portfolios: unknown[];
  rebalancingSessions: unknown[];
}

export function buildRecordBackup(
  records: RecordMap,
  accountTag: string,
  now = new Date()
): RecordBackup {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    accountTag,
    records: [...records.values()]
      .filter((r) => SYNCED_TYPES.includes(r.type))
      .map((r) => ({
        type: r.type,
        id: r.id,
        parentId: r.parentId,
        sortKey: r.sortKey,
        fields: r.fields,
      })),
  };
}

export type ParsedBackupFile =
  | { kind: "records"; schemaVersion: number; accountTag: string | null; records: BackupRecord[] }
  | { kind: "too_new"; schemaVersion: number }
  | { kind: "invalid" };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isBackupRecord(value: unknown): value is BackupRecord {
  return (
    isObject(value) &&
    typeof value.type === "string" &&
    typeof value.id === "string" &&
    (value.parentId === null || typeof value.parentId === "string") &&
    (value.sortKey === null || typeof value.sortKey === "string") &&
    isObject(value.fields)
  );
}

/** 파일을 읽는다. 레코드 형식이면 앱 버전까지 올린 레코드. */
export function parseBackupFile(raw: unknown): ParsedBackupFile {
  if (!isObject(raw)) return { kind: "invalid" };
  if (raw.format !== BACKUP_FORMAT) return { kind: "invalid" };
  const version = raw.schemaVersion;
  if (
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version < MIN_BACKUP_SCHEMA
  ) {
    return { kind: "invalid" };
  }
  if (version > SCHEMA_VERSION) return { kind: "too_new", schemaVersion: version };
  if (!Array.isArray(raw.records) || !raw.records.every(isBackupRecord)) return { kind: "invalid" };
  return {
    kind: "records",
    schemaVersion: version,
    accountTag: typeof raw.accountTag === "string" ? raw.accountTag : null,
    records: upgrade(raw.records, version),
  };
}

/**
 * 파일 버전 → 앱 버전 (기기·서버 backfill 과 같은 `up` 단계, 단계는 지우지 않는다 — 오래된 백업이 여러 버전을
 * 건너뛴다). 레코드 모양만 바꾸고 목록 순서는 이어받는다.
 */
function upgrade(records: BackupRecord[], from: number): BackupRecord[] {
  if (from === SCHEMA_VERSION) return records;
  return upgradeRecords(
    records.map((r) => ({
      type: r.type,
      id: r.id,
      parentId: r.parentId,
      sortKey: r.sortKey,
      values: r.fields,
    })),
    from
  ).map((r) => ({
    type: r.type,
    id: r.id,
    parentId: r.parentId,
    sortKey: r.sortKey ?? null,
    fields: r.values,
  }));
}

const SECTION_STORES: Array<[keyof StoreSections, RecordStoreKey, string]> = [
  ["investments", INVESTMENT_STORE, "investments"],
  ["portfolios", PORTFOLIO_STORE, "portfolios"],
  ["rebalancingSessions", REBALANCING_STORE, "sessions"],
];

/** 레코드 → store 모양 구역. */
export function recordsToSections(records: BackupRecord[]): StoreSections {
  const map: RecordMap = new Map(records.map((r) => [recordKey(r.type, r.id), r as LocalRecord]));
  return {
    investments: composeStore(INVESTMENT_STORE, map).investments as unknown[],
    portfolios: composeStore(PORTFOLIO_STORE, map).portfolios as unknown[],
    rebalancingSessions: composeStore(REBALANCING_STORE, map).sessions as unknown[],
  };
}

/** store 모양 구역 → 레코드 (`recordsToSections` 의 반대, store 의 decompose). */
export function sectionsToRecords(
  sections: StoreSections,
  current: RecordMap
): { records: BackupRecord[]; types: string[] } {
  const types = SECTION_STORES.flatMap(([, key]) => STORE_SHAPES[key].types);
  let map: RecordMap = new Map([...current].filter(([, r]) => !types.includes(r.type)));
  const pending = new Map<string, string | null>();
  for (const [section, key, field] of SECTION_STORES) {
    const plan = decomposeStore(key, { [field]: sections[section] }, map);
    if (plan) map = applyChangesToMap(map, planStoreChanges(key, plan, map, pending));
  }
  return { records: [...map.values()].filter((r) => types.includes(r.type)), types };
}

/**
 * 불러오기 → 기기 레코드 변경. `types` 의 지금 레코드 중 파일에 없는 것은 지운다 (파일의 항목으로
 * 바꾼다). 파일의 레코드는 통째로 쓴다 (기기 저장소가 정의로 검증한다).
 */
export function planImport(
  records: BackupRecord[],
  types: readonly string[],
  current: RecordMap
): RecordChange[] {
  const keep = new Set(records.map((r) => recordKey(r.type, r.id)));
  const changes: RecordChange[] = records
    .filter((r) => types.includes(r.type))
    .map((r) => ({ op: "put", ...r }));
  for (const [k, record] of current) {
    if (types.includes(record.type) && !keep.has(k)) {
      changes.push({ op: "delete", type: record.type, id: record.id });
    }
  }
  return changes;
}
