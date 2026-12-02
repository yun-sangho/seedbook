import { SCHEMA_VERSION } from "@seedbook/domain";
import { needsUpgrade, type UpgradeRecord, upgradeRecords } from "@seedbook/domain/upgrade";
import type { RecordChange } from "./changes";
import { type LocalRecord, type RecordMap, recordKey, SYNCED_TYPES } from "./records";
import { recordLocalChanges, type ShadowEntry, type SyncState } from "./sync-state";

/**
 * 기기 레코드를 지금 스키마 버전으로 올린다 (깨는 변경의 `up` 단계 — 서버 backfill·백업 불러오기와 같은
 * `upgradeRecords`, 같은 id). 계정 자리마다 한 번, 기기 레코드를 처음 읽거나 쓰기 전에 돈다 (`record-layer.ts`).
 *
 * - 기기 레코드: 올린 값을 패치로 쓴다 (정의 밖 옛 필드는 남는다 — `up` 단계는 남은 옛 필드를 다시 받아도 그대로
 *   둔다). id 가 바뀐 레코드(리밸런싱 할 일)는 옛 id 를 지우고 새 id 로 쓴다. 단계가 버린 동기화 타입 레코드(v6
 *   리밸런싱)는 지운다. 없어진 타입(계좌 금액 기록)은 지우지 않고 둔다 — 동기화 타입이 아니라 읽히지 않는다.
 * - 동기화 상태 (cloud): 섀도(서버가 알려 준 값)도 같은 단계로 올리고, outbox 는 올린 섀도와 올린 기기 레코드의
 *   차이로 다시 만든다 — 옛 모양의 보내지 못한 변경이 새 모양으로 바뀐다. 서버는 같은 단계를 backfill 로 돌리므로
 *   올린 섀도와 서버 값이 같다.
 */

/** 기기가 어느 스키마 버전까지 올렸는지 (계정 자리의 작은 값). */
export const DEVICE_SCHEMA_KEY = "seedbook.records.schema";

/**
 * 이 표시가 없는 기기의 레코드 버전. 표시는 v5 에서 생겼다 — 그 전 기기는 v4 로 본다 (v3 포트폴리오의 목표는
 * `legacy-goals.ts` 가 읽을 때 따로 올린다).
 */
export const UNMARKED_SCHEMA = 4;

/** 표시된 버전 (없거나 읽을 수 없으면 `UNMARKED_SCHEMA`). */
export function deviceSchemaVersion(raw: string | null): number {
  const version = raw === null ? Number.NaN : Number(raw);
  return Number.isSafeInteger(version) && version >= 1 ? version : UNMARKED_SCHEMA;
}

const toUpgrade = (r: LocalRecord): UpgradeRecord => ({
  type: r.type,
  id: r.id,
  parentId: r.parentId,
  sortKey: r.sortKey,
  values: r.fields,
});

/** 레코드를 올린 결과 — 그대로인 레코드는 같은 참조. */
export function upgradeRecordMap(records: RecordMap, fromVersion: number): RecordMap {
  if (!needsUpgrade(fromVersion)) return records;
  const upgraded = upgradeRecords([...records.values()].map(toUpgrade), fromVersion);
  const next: RecordMap = new Map();
  for (const u of upgraded) {
    const k = recordKey(u.type, u.id);
    const before = records.get(k);
    next.set(k, {
      type: u.type,
      id: u.id,
      parentId: u.parentId,
      // 단계가 sortKey 를 정했으면(비운 것 포함) 그 값, 아니면 원래 키를 이어받는다.
      sortKey: u.sortKey !== undefined ? u.sortKey : (before?.sortKey ?? null),
      // 기기에는 정의 밖 필드(기기 상태·옛 필드)도 남는다 — 같은 id 면 원래 필드 위에 올린 값을 얹는다.
      fields: before ? { ...before.fields, ...u.values } : u.values,
    });
  }
  return next;
}

/**
 * 기기 레코드를 올리는 변경 — 바뀌었거나 새로 생긴 레코드는 put, 사라진 레코드는 delete. 동기화하지 않는 없어진
 * 타입(계좌 금액 기록)의 레코드는 건드리지 않는다. 동기화 타입인데 단계가 버린 레코드(v6 리밸런싱)는 지운다.
 */
export function planRecordUpgrade(records: RecordMap, fromVersion: number): RecordChange[] {
  const next = upgradeRecordMap(records, fromVersion);
  if (next === records) return [];
  // 올린 결과에 남은 타입과 지금 동기화하는 타입의 레코드는 사라졌으면 지운다 (동기화 타입이 아니면 읽히지
  // 않으니 둔다).
  const deletable = new Set([...[...next.values()].map((r) => r.type), ...SYNCED_TYPES]);
  const changes: RecordChange[] = [];
  for (const [k, r] of records) {
    if (next.has(k) || !deletable.has(r.type)) continue;
    changes.push({ op: "delete", type: r.type, id: r.id });
  }
  for (const [k, r] of next) {
    const before = records.get(k);
    if (before && JSON.stringify(before) === JSON.stringify(r)) continue;
    changes.push({
      op: "put",
      type: r.type,
      id: r.id,
      parentId: r.parentId,
      sortKey: r.sortKey,
      fields: r.fields,
    });
  }
  return changes;
}

/**
 * 동기화 상태를 올린다: 섀도를 같은 단계로 올리고 outbox 를 (올린 섀도 → 올린 기기 레코드) 차이로 다시 만든다.
 * `local` 은 올린 뒤의 기기 레코드. 바꿀 것이 없으면 같은 참조.
 */
export function upgradeSyncState(
  state: SyncState,
  fromVersion: number,
  local: RecordMap
): SyncState {
  const shadowEntries = Object.entries(state.shadow);
  if (!needsUpgrade(fromVersion)) return state;
  if (shadowEntries.length === 0 && Object.keys(state.outbox).length === 0) return state;

  const before: RecordMap = new Map();
  for (const [k, e] of shadowEntries) {
    const [type, ...rest] = k.split(":");
    before.set(k, {
      type: type as string,
      id: rest.join(":"),
      parentId: e.parentId,
      sortKey: e.sortKey,
      fields: e.fields,
    });
  }
  const upgraded = upgradeRecordMap(before, fromVersion);
  const shadow: Record<string, ShadowEntry> = {};
  for (const [k, r] of upgraded) {
    // 새로 생긴 레코드(리밸런싱의 계좌, 새 키의 할 일)는 부모(또는 옛 줄)의 번호를 이어받는다 — 서버 backfill 이
    // 같은 값을 쓰고 새 번호를 주면 pull 이 덮는다.
    const origin = state.shadow[k] ?? (r.parentId ? findParentShadow(state, r.parentId) : null);
    shadow[k] = {
      parentId: r.parentId,
      changeSeq: origin?.changeSeq ?? "0",
      sortKey: r.sortKey,
      fields: r.fields,
    };
  }
  return recordLocalChanges({ ...state, shadow, outbox: {} }, upgraded, local);
}

function findParentShadow(state: SyncState, parentId: string): ShadowEntry | null {
  for (const [k, e] of Object.entries(state.shadow)) if (k.endsWith(`:${parentId}`)) return e;
  return null;
}

/** 올릴 것이 있는 버전인지 (표시가 지금 버전보다 낮다). */
export function deviceNeedsUpgrade(fromVersion: number): boolean {
  return fromVersion < SCHEMA_VERSION;
}
