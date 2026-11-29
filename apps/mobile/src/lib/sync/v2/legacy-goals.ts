import { type UpgradeRecord, upgradeRecords } from "@seedbook/domain/upgrade";
import { type LocalRecord, type RecordMap, recordKey } from "./records";

/** v3 포트폴리오 레코드의 식물 필드 — 기기에 남아 있으면 목표가 생기기 전에 저장된 포트폴리오다. */
const LEGACY_PLANT_FIELDS = ["goalAmount", "stageGoals", "goalHistory", "fruitGoal", "growthStage"];

/**
 * 목표(스키마 v4)가 생기기 전에 기기에 저장된 포트폴리오의 식물 필드를 목표·소원 레코드로 본다 (`up` 단계 —
 * 서버 backfill·백업과 같은 `upgradeRecords`, 같은 id). 목표 레코드가 이미 있는 포트폴리오는 건드리지 않는다.
 * 만든 레코드는 다음 저장 때 기기에 쓰이고(서버에는 같은 id 라 패치), 옛 필드는 정의 밖이라 보내지 않는다.
 * 기기에만 있던 수확 기록(`harvest`, 없어진 타입)은 읽을 때 격리되므로 여기서 다루지 않는다.
 */
export function withLegacyGoals(records: RecordMap): RecordMap {
  const hasGoal = new Set<string>();
  for (const r of records.values()) if (r.type === "goal" && r.parentId) hasGoal.add(r.parentId);
  const legacy: UpgradeRecord[] = [];
  for (const r of records.values()) {
    if (r.type !== "portfolio" || hasGoal.has(r.id)) continue;
    if (!LEGACY_PLANT_FIELDS.some((name) => name in r.fields)) continue;
    legacy.push({ type: r.type, id: r.id, parentId: r.parentId, values: r.fields });
  }
  if (legacy.length === 0) return records;
  const added: LocalRecord[] = upgradeRecords(legacy, 3, 4)
    .filter((r) => r.type === "goal" || r.type === "wish")
    .map((r) => ({
      type: r.type,
      id: r.id,
      parentId: r.parentId,
      sortKey: null,
      fields: r.values,
    }));
  if (added.length === 0) return records;
  const next = new Map(records);
  for (const r of added) next.set(recordKey(r.type, r.id), r);
  return next;
}
