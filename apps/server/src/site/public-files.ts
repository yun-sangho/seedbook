import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

/**
 * 서버의 `public/` 파일 — 최상위 주소로 주는 것: 아이콘(`/favicon.ico`·`/icon.svg`·`/apple-icon.png`,
 * `pnpm brand:icons` 가 만든다)과 예전 PWA 서비스 워커 자리의 kill switch(`/sw.js`). 소개 사이트 페이지가 이
 * 아이콘을 가리킨다. 소개 사이트 자체는 운영 Caddy 가 정적 파일로 준다 (`deploy/caddy/seedbook.caddy`).
 * 최상위 이름 하나(`/<이름>`)만 본다. 없으면 null.
 */

const CONTENT_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/** 서비스 워커는 브라우저가 매번 새로 확인해야 해제(kill switch)가 바로 퍼진다. */
const SERVICE_WORKER = "sw.js";
const NO_CACHE = "no-cache";
/** 이름이 바뀌지 않는 아이콘 등. */
const PUBLIC_CACHE = "public, max-age=3600";

/** `dir` 안의 파일 내용. 폴더 밖으로 나가는 경로(`..`)·폴더·없는 파일은 null. */
async function readFileIn(dir: string, relativePath: string): Promise<Buffer | null> {
  const root = resolve(dir);
  const file = resolve(root, relativePath);
  if (!file.startsWith(`${root}${sep}`)) return null;
  try {
    if (!(await stat(file)).isFile()) return null;
    return await readFile(file);
  } catch {
    return null;
  }
}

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
