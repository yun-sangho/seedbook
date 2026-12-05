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
    by: "scenarios",
    note: "시나리오 사용자를 찾는 `dev-scenario` 연결 하나 (카카오·Apple 연결은 실제 로그인으로 만든다)",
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
    reason:
      "자산 알림 기록 — 장 마감 작업(`pnpm job daily-close`)이 cloud 사용자를 그날 종가로 판단해 남긴다. 예시는 개발용 FAB '알림' 의 예시 알림",
  },
  notice: {
    by: "none",
    reason:
      "운영자가 내는 공지 — 사용자와 잇지 않고(가입한 뒤 낸 것이 보인다) 시나리오를 되돌리면 새 사용자에게 안 보인다. 개발용 FAB '알림' 의 예시 공지·`pnpm server:cli notice:publish` 로 낸다",
  },
  notice_read: { by: "none", reason: "공지 읽음 — 알림함에서 공지를 읽을 때 생긴다" },
  notification_setting: {
    by: "scenarios",
    note: "drifting: 3일째·매주·크게 벗어나면 바로·끈 화분",
  },
  drift_notification_state: { by: "scenarios", note: "drifting: 7·14·28일째에 알린 차례" },
  user_consent: { by: "scenarios", note: "new-user 를 뺀 모두 — 지금 공개된 약관 버전에 동의" },
  legal_document: {
    by: "none",
    reason: "공개한 약관 버전 — `db:legal:publish` 가 넣고, 없으면 레포의 문서를 쓴다",
  },

  investment_account: { by: "scenarios", note: "계좌 (dev·화분 시나리오 모두, 나라는 모두 KR)" },
  stock_holding: { by: "scenarios", note: "보유 종목 (종가로 금액을 맞춘 수량)" },
  cash_item: { by: "scenarios", note: "예수금" },
  account_value_record: {
    by: "scenarios",
    note: "dev: 30일 매일 자동 반영 + 예수금 변경 한 줄",
  },
  portfolio: { by: "scenarios", note: "빈 화분·씨앗·자란 식물·이탈·비" },
  portfolio_value_record: {
    by: "scenarios",
    note: "dev: 30일 매일 자동 반영 (연결된 계좌의 합) · drifting: 기준 벗어남 줄",
  },
  total_value_record: {
    by: "scenarios",
    note: "dev: 30일 하루 한 줄 (모든 계좌 총액·투자원금의 합)",
  },
  portfolio_allocation: { by: "scenarios", note: "목표 비중" },
  portfolio_goal: {
    by: "scenarios",
    note: "식물 목표 — 진행 중(seed-planted·near-goal·drifting…)·지난 목표(near-goal)",
  },
  goal_wish: { by: "scenarios", note: "목표의 이루면 하고 싶은 일 (seed-planted·near-goal)" },
  rebalancing: { by: "scenarios", note: "rebalancing: 진행 중 세션" },
  rebalancing_account: { by: "scenarios", note: "rebalancing: 세션의 계좌 (ISA)" },
  rebalancing_task: { by: "scenarios", note: "rebalancing: 체결·주문·대기 할 일, 유지 종목" },
  rebalancing_order: { by: "scenarios", note: "rebalancing: 체결·주문 중인 주문" },
  user_sync_state: { by: "scenarios", note: "레코드를 쓸 때 changeSeq 번호 (reserveChangeSeqs)" },
  user_preference: { by: "scenarios", note: "저장 방식 (cloud·local), rebalancing: 화면 설정" },

  app_bundle: {
    by: "none",
    reason: "OTA 번들 — 운영자 API 로 올린다 (`scripts/dev-app.mjs` 로 로컬 OTA)",
  },
  app_bundle_file: { by: "none", reason: "OTA 번들 본문 — app_bundle 과 같다" },
  app_bundle_report: { by: "none", reason: "기기가 보낸 OTA 적용 결과 — 사용자와 잇지 않는다" },

  job_run: {
    by: "none",
    reason: "서버 스케줄러 실행 기록 — 스케줄러가 돌 때 생긴다 (dev 는 SCHEDULER=on 일 때만)",
  },
};
