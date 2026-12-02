import { db } from "@seedbook/database";
import { isAppBundleId } from "@seedbook/domain/app-bundle";
import { bundleFileChecksum, readBundleFile } from "@server/app-bundles/app-bundles";

/**
 * 같은 id 의 본문은 바뀌지 않는다 (올릴 때 이미 있는 id 면 받지 않는다) — 오래 캐시한다. 내려진 번들은 이 라우트가
 * 404 로 답하고, 기기는 `/api/app-bundle/latest`(캐시 없음)가 알려 줄 때만 이 주소를 부르니 캐시가 내림을 막지 않는다.
 */
const CACHE_CONTROL = "public, max-age=31536000, immutable";

/** ETag = 번들 체크섬 (SHA-256). 같은 id 를 지웠다 다시 올려도 본문이 다르면 ETag 가 다르다. */
function etagOf(checksum: string): string {
  return `"${checksum}"`;
}

function matchesEtag(header: string | null, etag: string): boolean {
  if (!header) return false;
  return header
    .split(",")
    .map((value) => value.trim().replace(/^W\//, ""))
    .some((value) => value === etag || value === "*");
}

/**
 * OTA 번들 zip (`/api/app-bundle/latest` 가 알려 준 경로). 플러그인이 네이티브로 내려받고 체크섬·서명을
 * 확인한다. `If-None-Match` 가 맞으면 본문 없이 304.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isAppBundleId(id)) return Response.json({ error: "not found" }, { status: 404 });
  const checksum = await bundleFileChecksum(db, id);
  if (!checksum) return Response.json({ error: "not found" }, { status: 404 });
  const etag = etagOf(checksum);
  const cacheHeaders = { etag, "cache-control": CACHE_CONTROL };
  if (matchesEtag(request.headers.get("if-none-match"), etag)) {
    return new Response(null, { status: 304, headers: cacheHeaders });
  }
  const data = await readBundleFile(db, id);
  if (!data) return Response.json({ error: "not found" }, { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      ...cacheHeaders,
      "content-type": "application/zip",
      "content-length": String(data.length),
    },
  });
}
