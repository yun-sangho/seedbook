import { resolve } from "node:path";
import { serveSite } from "@server/site/static-site";

/**
 * 소개 사이트 (apps/site — 소개 `/`·약관 `/terms`·`/privacy`·자산 `/_site/*`). 빌드가 미리 그린 정적 파일
 * (`apps/site/dist`)을 그대로 준다 — 사이트에 없는 주소는 사이트의 404 페이지. `/api` 와 아이콘(`app/favicon.ico` 등)은
 * 더 구체적인 경로라 여기로 오지 않는다. 앱 경로는 `proxy.ts` 가 먼저 `/` 로 보낸다.
 *
 * Next 서버의 작업 폴더는 `apps/web` (dev, standalone 의 `server.js` 모두) 이라 사이트 빌드는 그 옆에 있다.
 * Docker 이미지는 `apps/site/dist` 를 같은 자리에 복사한다 (`Dockerfile`). dev 에서는 앱 dev 서버가 사이트 주소를
 * 사이트 dev 서버로 넘겨 여기로 오지 않는다.
 */
const SITE_DIST = resolve(process.cwd(), "../site/dist");

function handle(request: Request): Promise<Response> {
  return serveSite(request, SITE_DIST);
}

export const GET = handle;
export const HEAD = handle;
