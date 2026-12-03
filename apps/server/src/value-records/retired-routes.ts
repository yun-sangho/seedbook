import { resolveUserId } from "@server/lib/auth-server";

/**
 * 옛 기록 API (`/api/account-snapshots`·`/api/portfolio-snapshots`·`/api/account-value-events`) — 일별 기록·변경
 * 이벤트를 새 계좌·포트폴리오 기록(`/api/value-records`)으로 바꾸며 그 표를 지웠다. 지원 빌드 iOS 1.0.0(6) 이 계좌 기록
 * 탭과 모드 전환에서 `/api/account-snapshots` 를 부르므로, 그 앱이 깨지지 않게 주소와 응답 모양만 남긴다: GET 은 빈
 * 목록, POST 는 받기만 하고 성공 (`{ saved: 0 }`). 로그인은 그대로 확인한다.
 *
 * 1.0.0 이 지원 빌드에서 빠지면(`@seedbook/domain/supported-builds`) 이 라우트들과 함께 지운다.
 */
export function retiredRecordRoute(listKey: "snapshots" | "events") {
  return {
    async GET(request: Request): Promise<Response> {
      if (!(await resolveUserId(request))) return unauthorized();
      return Response.json({ [listKey]: [] });
    },
    async POST(request: Request): Promise<Response> {
      if (!(await resolveUserId(request))) return unauthorized();
      return Response.json({ saved: 0 });
    },
  };
}

function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}
