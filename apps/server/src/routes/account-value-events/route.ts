import { retiredRecordRoute } from "@server/value-records/retired-routes";

/**
 * 옛 금액 변경 이벤트 API — 표를 지우고 주소와 응답 모양만 남겼다 (GET 빈 목록, POST 받기만). 1.0.0 이 지원 빌드에서 빠지면
 * 지운다 (`retiredRecordRoute`).
 */
export const { GET, POST } = retiredRecordRoute("events");
