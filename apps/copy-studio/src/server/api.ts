import type { HistoryItem, SaveResult, StudioEntry } from "@seedbook/copy/studio";

/** 검수 앱 API 의 경로 → 처리 (`plugin.ts` 가 dev 서버 미들웨어로 건다). 서버 쪽 일은 `@seedbook/copy/studio`. */

export interface StudioBackend {
  list: () => StudioEntry[];
  save: (key: string, text: string) => SaveResult;
  setReviewed: (key: string, approved: boolean) => SaveResult;
  history: (key: string) => HistoryItem[];
}

export interface StudioResponse {
  status: number;
  body: unknown;
}

const ENTRY = /^\/api\/entries\/([a-z][a-z0-9_]*)$/;
const HISTORY = /^\/api\/entries\/([a-z][a-z0-9_]*)\/history$/;
const REVIEW = /^\/api\/entries\/([a-z][a-z0-9_]*)\/review$/;

function saved(result: SaveResult): StudioResponse {
  return result.ok
    ? { status: 200, body: { entry: result.entry } }
    : { status: 422, body: { problems: result.problems } };
}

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
  const review = pathname.match(REVIEW);
  if (method === "PUT" && review?.[1]) {
    const approved = (body as { approved?: unknown } | null)?.approved;
    if (typeof approved !== "boolean") {
      return { status: 400, body: { problems: ["approved 가 없다"] } };
    }
    return saved(studio.setReviewed(review[1], approved));
  }
  const entry = pathname.match(ENTRY);
  if (method === "PUT" && entry?.[1]) {
    const text = (body as { text?: unknown } | null)?.text;
    if (typeof text !== "string") return { status: 400, body: { problems: ["text 가 없다"] } };
    return saved(studio.save(entry[1], text));
  }
  return { status: 404, body: { error: "not-found" } };
}
