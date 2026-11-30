/**
 * 데이터 모양 버전 (설계 §7.6).
 * - `SCHEMA_VERSION`: 레코드 정의가 바뀌면 (확장 포함) 직전 출시 스냅샷보다 크게 올린다.
 * - `MIN_SCHEMA`: 서버가 받는 가장 옛 버전. 깨는 변경 때만 올린다 — 그 아래 앱은 동기화가 멈춘다.
 *
 * `pnpm schema:check` 가 출시 스냅샷(`schema-snapshots/v<N>.json`)과 비교해 이 규칙을 확인한다.
 * 첫 스냅샷 `v1` 은 동기화 v2-5 (v2 클라이언트가 모바일 웹으로 배포된 뒤) 에 커밋했다. 출시할 때마다
 * `pnpm --filter @seedbook/domain schema:snapshot` 으로 새 스냅샷을 남긴다.
 */
export const SCHEMA_VERSION = 6;
/**
 * 4: 목표 재설계 — 포트폴리오 식물 필드·수확 기록을 `goal`·`wish` 로 옮겼다.
 * 5: 출시 전 데이터 구조 정리 — 계좌 금액 기록·평가금액·통화·메모 제거, 계좌 종류·매매를 코드값으로, 리밸런싱을
 *    계좌별 하위 레코드(`rebalancingAccount`)로 나누고 할 일에 계좌·상태를 둔다 (깨는 변경, `up` 단계 `upgrade.ts`).
 * 6: 계좌 나라 `account.country` (기본 KR) 추가 — 확장이라 `MIN_SCHEMA` 는 그대로.
 */
export const MIN_SCHEMA = 5;
