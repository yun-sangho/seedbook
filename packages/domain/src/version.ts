/**
 * 데이터 모양 버전 (설계 §7.6).
 * - `SCHEMA_VERSION`: 레코드 정의가 바뀌면 (확장 포함) 직전 출시 스냅샷보다 크게 올린다.
 * - `MIN_SCHEMA`: 서버가 받는 가장 옛 버전. 깨는 변경 때만 올린다 — 그 아래 앱은 동기화가 멈춘다.
 *
 * `pnpm schema:check` 가 출시 스냅샷(`schema-snapshots/v<N>.json`)과 비교해 이 규칙을 확인한다.
 * 첫 스냅샷 `v1` 은 동기화 v2-5 (v2 클라이언트가 모바일 웹으로 배포된 뒤) 에 커밋했다. 출시할 때마다
 * `pnpm --filter @seedbook/domain schema:snapshot` 으로 새 스냅샷을 남긴다.
 */
export const SCHEMA_VERSION = 10;
/**
 * 4: 목표 재설계 — 포트폴리오 식물 필드·수확 기록을 `goal`·`wish` 로 옮겼다.
 * 5: 출시 전 데이터 구조 정리 — 계좌 금액 기록·평가금액·통화·메모 제거, 계좌 종류·매매를 코드값으로, 리밸런싱을
 *    계좌별 하위 레코드(`rebalancingAccount`)로 나누고 할 일에 계좌·상태를 둔다 (깨는 변경, `up` 단계 `upgrade.ts`).
 * 6: 계좌 나라 `account.country` (기본 KR) 추가 — 확장이라 `MIN_SCHEMA` 는 그대로.
 * 7: 출시 전 리밸런싱 다시 설계 — 상태 칸(status·endedAt·stopReason), 계좌 줄에 시작 예수금·거래 가능 금액,
 *    할 일은 계좌 줄 아래 포트폴리오 종목마다(유지 포함) 시작 스냅샷, 주문은 하위 레코드 `rebalancingOrder`,
 *    결과 JSON 제거 (깨는 변경, `up` 단계는 옛 리밸런싱 레코드를 버린다 — 새 모양에 필요한 시작 스냅샷이 없다).
 * 8: 출시 전 목록 순서 `sortKey` 를 포트폴리오에만 남긴다 — 계좌·보유 종목·현금·비중·목표·소원은 화면이 필드로
 *    정렬하고 같으면 id 순이다 (깨는 변경, `up` 단계는 그 타입의 sortKey 를 비운다).
 * 9: 출시 전 칸 타입 정리 — 주문 체결 금액 `rebalancingOrder.filledAmount` 를 실수(decimal)에서 금액(money, 원 정수)으로
 *    (깨는 변경, `up` 단계는 그 값을 반올림한다).
 * 10: 목표를 정한 방식 `goal.increaseUnit`·`goal.increaseValue` 추가 — 확장이라 `MIN_SCHEMA` 는 그대로.
 */
export const MIN_SCHEMA = 9;
