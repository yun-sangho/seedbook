import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { buildSiteContentSecurityPolicy } from "@mobile/lib/csp";
import { SITE_BASE, SITE_HTML_FILES, siteHtmlFile, sitePageFor } from "@site/pages";

/**
 * 소개 사이트(apps/site)의 빌드 결과 `dist/` 를 준다 — 페이지 주소(`/`·`/terms/<버전>` …)는 미리 그린 HTML,
 * `/_site/*` 는 그 아래 파일. 지금은 Next(apps/web) 의 catch-all 이 부르고, Hono 서버가 직접 서빙하게 되면 그쪽이
 * 같은 함수를 부른다.
 */

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/** 페이지는 매번 확인한다 — 배포하면 새 번들 이름을 바로 가리킨다. */
const PAGE_CACHE = "no-cache";
/** 빌드가 이름에 해시를 붙인 번들 (`/_site/assets/*`). */
const HASHED_CACHE = "public, max-age=31536000, immutable";
/** `public/` 에서 온 파일 (이름이 바뀌지 않는다). */
const PUBLIC_CACHE = "public, max-age=3600";

/** `dist` 안의 파일. 폴더 밖으로 나가는 경로(`..`)는 null. */
function fileInDist(dist: string, relativePath: string): string | null {
  const root = resolve(dist);
  const file = resolve(root, relativePath);
  return file.startsWith(`${root}${sep}`) ? file : null;
}

async function readFileIn(dist: string, relativePath: string): Promise<Buffer | null> {
  const file = fileInDist(dist, relativePath);
  if (!file) return null;
  try {
    if (!(await stat(file)).isFile()) return null;
    return await readFile(file);
  } catch {
    return null;
  }
}

function respond(
  request: Request,
  body: Buffer,
  {
    status = 200,
    contentType,
    cacheControl,
  }: { status?: number; contentType: string; cacheControl: string }
): Response {
  const headers = new Headers({ "content-type": contentType, "cache-control": cacheControl });
  if (contentType.startsWith("text/html")) {
    headers.set("content-security-policy", buildSiteContentSecurityPolicy());
  }
  return new Response(request.method === "HEAD" ? null : new Uint8Array(body), { status, headers });
}

async function notFound(request: Request, dist: string): Promise<Response> {
  const page = await readFileIn(dist, SITE_HTML_FILES["not-found"]);
  if (!page) return new Response("Not Found", { status: 404 });
  return respond(request, page, {
    status: 404,
    contentType: CONTENT_TYPES[".html"]!,
    cacheControl: PAGE_CACHE,
  });
}

/** `request` (GET·HEAD) 에 사이트 파일로 답한다. `dist` 는 사이트 빌드 결과 폴더 (`apps/site/dist`). */
export async function serveSite(request: Request, dist: string): Promise<Response> {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return notFound(request, dist);
  }

  if (pathname.startsWith(SITE_BASE)) {
    const relativePath = pathname.slice(SITE_BASE.length);
    const body = relativePath ? await readFileIn(dist, relativePath) : null;
    if (!body) return notFound(request, dist);
    return respond(request, body, {
      contentType: CONTENT_TYPES[extname(relativePath)] ?? "application/octet-stream",
      cacheControl: relativePath.startsWith("assets/") ? HASHED_CACHE : PUBLIC_CACHE,
    });
  }

  const page = sitePageFor(pathname);
  if (page.kind === "not-found") return notFound(request, dist);
  const body = await readFileIn(dist, siteHtmlFile(page));
  if (!body) return notFound(request, dist);
  return respond(request, body, { contentType: CONTENT_TYPES[".html"]!, cacheControl: PAGE_CACHE });
}
