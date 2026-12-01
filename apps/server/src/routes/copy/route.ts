import { liveCopyResponse } from "@server/copy/live-copy";

/** 지금 문구 (`server/copy/live-copy.ts`). 로그인 전 화면도 쓰므로 인증이 필요 없다. */
export function GET(request: Request): Response {
  return liveCopyResponse(request);
}
