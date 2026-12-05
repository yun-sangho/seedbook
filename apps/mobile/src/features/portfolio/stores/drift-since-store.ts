import {
  fetchServerDriftSince,
  readLocalDriftSince,
} from "@mobile/features/investments/utils/value-records-storage";
import { createAccountStateStorage } from "@mobile/lib/account-storage";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * 이탈 중인 포트폴리오와 이탈일 (KST `YYYY-MM-DD`) — 식물 시듦이 읽는다. 원본은 포트폴리오 기록의 이탈 줄이다
 * (`@seedbook/domain/v1/drift-since`): local 은 기기 기록, cloud 는 서버(`/api/value-records?only=drift`).
 *
 * cloud 는 마지막으로 받은 값을 계정별 기기 저장소에 두고, 받지 못하면 그 값을 그대로 쓴다 (한 번도 받지 못했으면
 * 시들지 않는다).
 */
interface DriftSinceState {
  /** 포트폴리오 id → 이탈일. 이탈이 아닌 포트폴리오는 없다. */
  since: Record<string, string>;
}

export const useDriftSinceStore = create<DriftSinceState>()(
  persist(() => ({ since: {} }), {
    name: "seedbook.drift-since",
    storage: createJSONStorage(() => createAccountStateStorage()),
    version: 1,
    merge: (persisted, current) => ({ ...current, since: readSince(persisted) }),
  })
);

function readSince(persisted: unknown): Record<string, string> {
  const since = (persisted as { since?: unknown } | null)?.since;
  if (typeof since !== "object" || since === null) return {};
  return Object.fromEntries(
    Object.entries(since).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
}

/** 이탈일을 다시 읽는다 (local 은 기기 기록, cloud 는 서버). 서버에 닿지 못하면 그대로 둔다. */
export async function refreshDriftSince(): Promise<void> {
  const read = getStorageMode() === "cloud" ? fetchServerDriftSince : readLocalDriftSince;
  const next = Object.fromEntries(await read());
  const current = useDriftSinceStore.getState().since;
  if (JSON.stringify(current) !== JSON.stringify(next))
    useDriftSinceStore.setState({ since: next });
}

/** 이탈일(KST 날짜)을 그날 KST 0시(ISO)로 — 식물 진행의 `driftSince` 모양. 이탈이 아니면 null. */
export function driftStartOf(since: Record<string, string>, portfolioId: string): string | null {
  const date = since[portfolioId];
  return date === undefined ? null : new Date(`${date}T00:00:00+09:00`).toISOString();
}
