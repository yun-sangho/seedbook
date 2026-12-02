import { m } from "@seedbook/domain/copy";
import type { RecordChange } from "./changes";
import type { SyncEngine } from "./engine";
import type { RecordLayer } from "./record-layer";
import {
  changedKnownFields,
  isSortable,
  knownFields,
  type LocalRecord,
  recordKey,
  SYNCED_TYPES,
} from "./records";
import { emptySyncState, type OutboxEntry, type ShadowEntry } from "./sync-state";

/**
 * 저장소 모드 전환 (설계 §5.5). 전환도 push/pull 이다 — envelope 번역기를 쓰지 않는다.
 *
 * - **local → cloud**: 서버 레코드를 받아, 로컬 레코드마다 서버에 없으면 만들고 있으면 다른 필드만
 *   패치한다 (로컬 우선). 서버에만 있는 레코드는 이어지는 전체 pull 로 기기에 들어온다 (합집합).
 *   목표(`goal`)는 id 가 포트폴리오·순번으로 정해져(결정적 키) 같은 목표끼리 필드별로 합쳐진다.
 * - **cloud → local**: 보내지 못한 변경을 먼저 보낸다 — 실패하면 전환을 막는다. 기기 레코드는 이미
 *   서버 레코드 전체(모르는 필드 포함)를 담고 있으니, 최신까지 받은 뒤 outbox·섀도를 비운다.
 *
 * 어느 쪽도 레코드를 지우지 않는다 — 단, 서버에서 지워진 레코드를 만들려 하면 삭제가 이긴다.
 *
 * 전환하는 동안에도 화면은 편집할 수 있다. local → cloud 는 합칠 기기 레코드를 읽는 순간부터 레이어를
 * cloud 로 보고 편집을 outbox 에 기록한다 (`setCloudOverride`) — 모드가 바뀌기 전 편집이 서버로 가고, 이어지는
 * 전체 pull 에 덮이지 않는다. cloud → local 은 "보내지 못한 변경 없음" 확인과 동기화 상태 지우기를 잠금
 * 하나 안에서 한다.
 */

export class ModeSwitchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModeSwitchError";
  }
}

/** 로컬 레코드 하나를 서버 값과 합치는 op 와 기기 변경. */
function mergeWithServer(
  local: LocalRecord,
  server: ShadowEntry | undefined,
  seq: number
): { entry: OutboxEntry | null; change: RecordChange | null } {
  const base = { type: local.type, id: local.id, parentId: local.parentId, seq };
  const sortKey =
    isSortable(local.type) && local.sortKey !== null && local.sortKey !== server?.sortKey
      ? { sortKey: local.sortKey }
      : {};
  if (!server) {
    return {
      entry: { ...base, op: "create", fields: knownFields(local.type, local.fields), ...sortKey },
      change: null,
    };
  }
  const fields = changedKnownFields(local.type, server.fields, local.fields);
  const change: RecordChange | null = null;
  if (Object.keys(fields).length === 0 && !("sortKey" in sortKey)) return { entry: null, change };
  return { entry: { ...base, op: "patch", fields, ...sortKey }, change };
}

/** local → cloud. 성공하면 동기화 상태가 서버와 맞춰져 있다 (호출한 쪽이 모드를 바꾸고 새로고침한다). */
export async function mergeLocalIntoCloud(
  engine: SyncEngine,
  layer: RecordLayer,
  now: () => string = () => new Date().toISOString()
): Promise<void> {
  const server = await engine.fetchServerRecords();
  if (!Array.isArray(server)) throw new ModeSwitchError(m.settings_storage_error_pull_failed());

  await layer.applySync((local) => {
    // 이 기기 레코드를 읽은 지금부터의 편집은 outbox 로 (잠금 안이라 그 사이에 낀 편집이 없다).
    layer.setCloudOverride(true);
    const state = emptySyncState(now());
    for (const record of server) {
      state.shadow[recordKey(record.type, record.id)] = {
        parentId: record.parentId,
        changeSeq: record.changeSeq,
        sortKey: record.sortKey,
        fields: record.fields,
      };
    }
    const changes: RecordChange[] = [];
    for (const [k, record] of local) {
      if (!SYNCED_TYPES.includes(record.type)) continue;
      state.seq += 1;
      const merged = mergeWithServer(record, state.shadow[k], state.seq);
      if (merged.entry) state.outbox[k] = merged.entry;
      if (merged.change) changes.push(merged.change);
    }
    return { state, changes, result: undefined };
  });

  try {
    if ((await engine.push()) !== "ok")
      throw new ModeSwitchError(m.settings_storage_error_push_failed());
    // 커서 없이 전부 받아 서버에만 있던 레코드까지 기기에 담는다.
    await layer.applySync((_local, state) => ({
      state: { ...state, cursor: null },
      changes: [],
      result: undefined,
    }));
    if ((await engine.pull()) !== "ok")
      throw new ModeSwitchError(m.settings_storage_error_pull_failed());
    if (Object.keys(layer.loadState().outbox).length > 0 && (await engine.push()) !== "ok") {
      throw new ModeSwitchError(m.settings_storage_error_push_failed());
    }
  } catch (error) {
    // 다시 시도하면 처음부터 다시 합친다 (몇 번을 해도 결과가 같다).
    layer.setCloudOverride(false);
    await layer.clearSyncState();
    throw error;
  }
}

/** cloud → local. 보내지 못한 변경이 남으면 막는다. */
export async function finishCloudForLocal(engine: SyncEngine, layer: RecordLayer): Promise<void> {
  const outcome = await engine.sync();
  if (outcome !== "ok" || !(await layer.clearSyncStateIfSent())) {
    throw new ModeSwitchError(m.settings_storage_error_pending_changes());
  }
}
