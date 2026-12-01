import { extname } from "node:path";
import { CONTENT_TYPES, readFileIn } from "./static-site";

/**
 * 서버의 `public/` 파일 — 사이트 빌드 밖에서 최상위 주소로 주는 것: 아이콘(`/favicon.ico`·`/icon.svg`·
 * `/apple-icon.png`, `pnpm brand:icons` 가 만든다)과 예전 PWA 서비스 워커 자리의 kill switch(`/sw.js`).
 * 최상위 이름 하나(`/<이름>`)만 본다. 없으면 null — 사이트가 답한다.
 */

/** 서비스 워커는 브라우저가 매번 새로 확인해야 해제(kill switch)가 바로 퍼진다. */
const SERVICE_WORKER = "sw.js";
const NO_CACHE = "no-cache";
/** 이름이 바뀌지 않는 아이콘 등. */
const PUBLIC_CACHE = "public, max-age=3600";

export async function servePublicFile(
  request: Request,
  publicDir: string
): Promise<Response | null> {
  const name = new URL(request.url).pathname.slice(1);
  if (!name || name.includes("/") || !extname(name)) return null;
  const body = await readFileIn(publicDir, name);
  if (!body) return null;
  return new Response(request.method === "HEAD" ? null : new Uint8Array(body), {
    headers: {
      "content-type": CONTENT_TYPES[extname(name)] ?? "application/octet-stream",
      "cache-control": name === SERVICE_WORKER ? NO_CACHE : PUBLIC_CACHE,
      "x-content-type-options": "nosniff",
    },
  });
}
