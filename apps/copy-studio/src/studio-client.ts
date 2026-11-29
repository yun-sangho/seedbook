import type { HistoryItem, StudioEntry } from "@seedbook/copy/studio";

/** 검수 앱 dev 서버의 API (`server/plugin.ts`). */

async function readJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

export async function fetchEntries(): Promise<StudioEntry[]> {
  const response = await fetch("/api/entries", { cache: "no-store" });
  if (!response.ok) throw new Error(`문구를 읽지 못했어요 (${response.status})`);
  return (await readJson<{ entries: StudioEntry[] }>(response)).entries;
}

export async function fetchHistory(key: string): Promise<HistoryItem[]> {
  const response = await fetch(`/api/entries/${key}/history`, { cache: "no-store" });
  if (!response.ok) throw new Error(`이력을 읽지 못했어요 (${response.status})`);
  return (await readJson<{ history: HistoryItem[] }>(response)).history;
}

export type SaveOutcome = { ok: true; entry: StudioEntry } | { ok: false; problems: string[] };

export async function saveEntry(key: string, text: string): Promise<SaveOutcome> {
  const response = await fetch(`/api/entries/${key}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (response.ok)
    return { ok: true, entry: (await readJson<{ entry: StudioEntry }>(response)).entry };
  const body = await readJson<{ problems?: string[] }>(response).catch(() => ({ problems: [] }));
  return {
    ok: false,
    problems: body.problems?.length ? body.problems : [`저장하지 못했어요 (${response.status})`],
  };
}

export async function setReviewed(key: string, approved: boolean): Promise<SaveOutcome> {
  const response = await fetch(`/api/entries/${key}/review`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ approved }),
  });
  if (response.ok) {
    return { ok: true, entry: (await readJson<{ entry: StudioEntry }>(response)).entry };
  }
  return { ok: false, problems: [`검수 상태를 바꾸지 못했어요 (${response.status})`] };
}
