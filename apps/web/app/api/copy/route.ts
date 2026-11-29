import { liveCopyResponse } from "@web/server/copy/live-copy";

// 문구를 고치면 다음 요청에 바로 바뀌어야 한다 — 빌드 때 정적 응답으로 굳히지 않는다.
export const dynamic = "force-dynamic";

/** 지금 문구 (`server/copy/live-copy.ts`). 로그인 전 화면도 쓰므로 인증이 필요 없다. */
export function GET(request: Request): Response {
  return liveCopyResponse(request);
}
