import { createHash } from "node:crypto";
import { BASE_COPY_LOCALE, bundledCopy, type CopyTexts } from "@seedbook/domain/copy";

/**
 * 지금 문구 (`GET /api/copy`). 원본은 레포 카탈로그 `packages/copy/messages/<locale>.json` 이고, 서버 빌드에
 * 생성 파일(`@seedbook/domain/copy.generated`)로 같이 들어간다 — dev 에서는 검수 앱(apps/copy-studio)이 카탈로그를
 * 고치고 생성 파일을 다시 만들면 dev 서버가 다시 떠 바로 바뀐다 (`scripts/dev-server.mjs`). 앱은 시작·포그라운드 때 받아 `setLiveCopy` 한다
 * (`apps/mobile/src/lib/live-copy.ts`). 원본을 DB 로 옮길 때 이 파일만 바꾼다.
 */

export interface LiveCopy {
  locale: string;
  /** 문구 표의 해시 — 같으면 앱이 다시 받지 않는다 (ETag·`?version=`). */
  version: string;
  texts: CopyTexts;
}

const LOCALE = /^[a-z]{2,3}(?:-[A-Z]{2})?$/;

const versions = new WeakMap<CopyTexts, string>();

function copyVersion(texts: CopyTexts): string {
  let version = versions.get(texts);
  if (!version) {
    const sorted = Object.keys(texts)
      .sort()
      .map((key) => [key, texts[key]]);
    version = createHash("sha256").update(JSON.stringify(sorted)).digest("hex").slice(0, 16);
    versions.set(texts, version);
  }
  return version;
}

/** 그 언어의 지금 문구. 모르는 언어면 null. */
export function readLiveCopy(locale: string = BASE_COPY_LOCALE): LiveCopy | null {
  if (!LOCALE.test(locale)) return null;
  const texts = bundledCopy(locale);
  if (!texts) return null;
  return { locale, version: copyVersion(texts), texts };
}

function etagOf(version: string): string {
  return `"copy-${version}"`;
}

/**
 * 응답. 앱이 가진 버전(`?version=` 또는 `If-None-Match`)과 같으면 304. 앱은 `?version=` 을 쓴다 — 네이티브 앱의
 * 다른 origin 요청에서 `If-None-Match`·`ETag` 를 쓰려면 CORS 헤더를 더 열어야 한다.
 */
export function liveCopyResponse(request: Request): Response {
  const url = new URL(request.url);
  const copy = readLiveCopy(url.searchParams.get("locale") ?? BASE_COPY_LOCALE);
  if (!copy) return Response.json({ error: "unknown-locale" }, { status: 404 });
  const etag = etagOf(copy.version);
  // 늘 다시 묻게 한다 (문구를 고치면 다음 포그라운드에 바로 바뀌어야 한다). 같으면 304 라 가볍다.
  const headers = { etag, "cache-control": "no-cache" };
  const known = url.searchParams.get("version");
  const ifNoneMatch = request.headers.get("if-none-match");
  if (known === copy.version || ifNoneMatch === etag) {
    return new Response(null, { status: 304, headers });
  }
  return Response.json(copy, { headers });
}
