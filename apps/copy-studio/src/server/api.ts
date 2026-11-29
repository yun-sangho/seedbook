import type { HistoryItem, SaveResult, StudioEntry } from "@seedbook/copy/studio";

/** 검수 앱 API 의 경로 → 처리 (`plugin.ts` 가 dev 서버 미들웨어로 건다). 서버 쪽 일은 `@seedbook/copy/studio`. */

export interface StudioBackend {
  list: () => StudioEntry[];
  save: (key: string, text: string) => SaveResult;
  history: (key: string) => HistoryItem[];
}

export interface StudioResponse {
  status: number;
  body: unknown;
}

const ENTRY = /^\/api\/entries\/([a-z][a-z0-9_]*)$/;
const HISTORY = /^\/api\/entries\/([a-z][a-z0-9_]*)\/history$/;

export function handleStudioApi(
  studio: StudioBackend,
  method: string,
  pathname: string,
  body: unknown
): StudioResponse {
  if (method === "GET" && pathname === "/api/entries") {
    return { status: 200, body: { entries: studio.list() } };
  }
  const history = pathname.match(HISTORY);
  if (method === "GET" && history?.[1]) {
    return { status: 200, body: { history: studio.history(history[1]) } };
  }
  const entry = pathname.match(ENTRY);
  if (method === "PUT" && entry?.[1]) {
    const text = (body as { text?: unknown } | null)?.text;
    if (typeof text !== "string") return { status: 400, body: { problems: ["text 가 없다"] } };
    const result = studio.save(entry[1], text);
    return result.ok
      ? { status: 200, body: { entry: result.entry } }
      : { status: 422, body: { problems: result.problems } };
  }
  return { status: 404, body: { error: "not-found" } };
}
