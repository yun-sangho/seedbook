/**
 * DB 표마다 dev 시드가 무엇으로 채우는지 (또는 왜 채우지 않는지). `schema.ts` 의 모든 표가 여기 있어야 한다 —
 * 새 표를 만들면 시드를 정하지 않고는 테스트(`seed-plan.test.ts`)를 통과하지 못한다. 동기화 레코드의 표
 * (`RECORDS` 의 `table`) 는 시나리오로 채워야 한다.
 *
 * - `scenarios`: dev 시나리오(`scenarios.ts`)가 채운다. `dev-scenarios.db.test.ts` 가 모든 시나리오를 시딩한 뒤
 *   시나리오 사용자의 행이 실제로 있는지 본다.
 * - `stock-fixture`: 종목 시드 fixture (`packages/database/seed-data`, `pnpm db:seed`).
 * - `none`: 시드하지 않는다. 이유를 적는다.
 */
export type SeedPlanEntry =
  | { by: "scenarios"; note: string }
  | { by: "stock-fixture" }
  | { by: "none"; reason: string };

export const SEED_PLAN: Record<string, SeedPlanEntry> = {
  Stock: { by: "stock-fixture" },
  StockPrice: { by: "stock-fixture" },
  StockQuote: {
    by: "none",
    reason: "장중 현재가 캐시 — 요청 때 네이버 시세로 채운다. 비어 있으면 종가를 쓴다",
  },

  user: { by: "scenarios", note: "시나리오마다 한 명 (닉네임·씨앗 아바타)" },
  session: { by: "scenarios", note: "시나리오마다 고정 토큰 세션 (빠른 로그인)" },
  account: {
    by: "none",
    reason: "카카오·Apple 계정 연결 — 빠른 로그인은 세션만 쓰고, 연결은 실제 로그인으로 만든다",
  },
  verification: { by: "none", reason: "OAuth 진행 중 임시 값 — 로그인할 때만 생긴다" },
  device_credential: {
    by: "none",
    reason: "생체 인증 로그인 토큰 — 기기 Keychain 의 토큰과 짝이라 시드로 만들 수 없다",
  },
  push_device: {
    by: "none",
    reason: "APNs 기기 토큰 — 실제 기기(시뮬레이터)가 등록해야 의미가 있다",
  },
  push_notification_log: {
    by: "none",
    reason: "보낸 푸시 기록 — 푸시를 받을 기기(push_device)가 있어야 생긴다",
  },
  notification_setting: {
    by: "scenarios",
    note: "drifting: 3일째·매주·크게 벗어나면 바로·끈 화분",
  },
  drift_notification_state: { by: "scenarios", note: "drifting: 7·14·28일째 이탈 상태" },
  user_consent: { by: "scenarios", note: "new-user 를 뺀 모두 — 지금 공개된 약관 버전에 동의" },
  legal_document: {
    by: "none",
    reason: "공개한 약관 버전 — `db:legal:publish` 가 넣고, 없으면 레포의 문서를 쓴다",
  },

  investment_account: { by: "scenarios", note: "계좌 (dev·화분 시나리오 모두)" },
  investment_record: { by: "none", reason: "v5 에서 레코드를 지웠다 (다음 PR 에서 표째 지운다)" },
  stock_holding: { by: "scenarios", note: "보유 종목 (종가로 금액을 맞춘 수량)" },
  cash_item: { by: "scenarios", note: "예수금" },
  investment_account_snapshot: { by: "scenarios", note: "dev: 30일 평일 계좌 총액 기록" },
  portfolio: { by: "scenarios", note: "빈 화분·씨앗·자란 식물·이탈·비" },
  portfolio_allocation: { by: "scenarios", note: "목표 비중" },
  portfolio_goal: {
    by: "scenarios",
    note: "식물 목표 — 진행 중(seed-planted·near-goal·drifting…)·지난 목표(near-goal)",
  },
  goal_wish: { by: "scenarios", note: "목표의 이루면 하고 싶은 일 (seed-planted·near-goal)" },
  plant_harvest: {
    by: "none",
    reason: "v4 에서 portfolio_goal 로 옮겼다 (db:backfill:goals). 다음 PR 에서 지우는 옛 표",
  },
  rebalancing: { by: "scenarios", note: "rebalancing: 진행 중 세션" },
  rebalancing_account: { by: "scenarios", note: "rebalancing: 세션의 계좌 (ISA)" },
  rebalancing_task: { by: "scenarios", note: "rebalancing: 체결·주문·대기 할 일" },
  user_sync_state: { by: "scenarios", note: "레코드를 쓸 때 changeSeq 번호 (reserveChangeSeqs)" },
  user_preference: { by: "scenarios", note: "저장 방식 (cloud·local), rebalancing: 화면 설정" },

  app_bundle: {
    by: "none",
    reason: "OTA 번들 — 운영자 API 로 올린다 (`scripts/dev-app.mjs` 로 로컬 OTA)",
  },
  app_bundle_file: { by: "none", reason: "OTA 번들 본문 — app_bundle 과 같다" },
  app_bundle_report: { by: "none", reason: "기기가 보낸 OTA 적용 결과 — 사용자와 잇지 않는다" },
};
