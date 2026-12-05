import {
  NOTIFICATION_DRIFT_SETTINGS_PATH,
  NOTIFICATION_INBOX_DELETE_PATH,
  NOTIFICATION_INBOX_PATH,
  NOTIFICATION_SETTINGS_PATH,
} from "@mobile/features/notifications/utils/notification-links";
import type { LinkResultParams } from "@mobile/lib/login-methods";
import { type SeedPluginOptions, seedPlugin } from "@seed-design/stackflow";
import { defineConfig } from "@stackflow/config";
import { historySyncPlugin } from "@stackflow/plugin-history-sync";
import { basicRendererPlugin } from "@stackflow/plugin-renderer-basic";
import { stackflow } from "@stackflow/react";
import {
  AccountDetailActivity,
  AccountNewActivity,
  AccountRecordsMonthActivity,
  DataBackupActivity,
  DeleteAccountActivity,
  LoginMethodsActivity,
  NotificationDriftSettingsActivity,
  NotificationInboxActivity,
  NotificationInboxDeleteActivity,
  NotificationsActivity,
  PortfolioDetailActivity,
  PortfolioGoalActivity,
  PortfolioGoalEditActivity,
  PortfolioGoalNewActivity,
  PortfolioGoalsActivity,
  PortfolioNewActivity,
  PortfolioRecordsMonthActivity,
  PortfolioStocksEditActivity,
  PortfolioWeightsEditActivity,
  PrivacyActivity,
  ProfileActivity,
  RebalancingDetailActivity,
  RebalancingNewActivity,
  RebalancingPlanActivity,
  RebalancingSessionActivity,
  RebalancingTradeActivity,
  StorageModeActivity,
  TabsActivity,
  TermsActivity,
  ThemeActivity,
  TotalValueActivity,
  TotalValueMonthActivity,
} from "./activities";
import { createAddressBarHistory } from "./address-bar-history";
import { registerAppRoutes, stackControlPlugin } from "./stack-control";
import { type TabKey, type TabsParams, tabOf, tabParams, tabPath } from "./tabs";

/**
 * 앱 화면 스택. 하단 탭 5개(설정 포함)는 루트 activity `Tabs` 하나에 담아
 * 탭을 옮겨도 화면이 남고(stack-control.ts 의 `switchTab`), 상세 화면은 `push` 로 쌓는다.
 *
 * URL 은 구역별 최상위 경로다 (`/home`·`/accounts/:id`·`/settings/...`, 규칙은 `lib/device.ts`). 웹 서버가
 * 앱 경로에 앱의 index.html 을 주고, 번들 앱은 `/` 로 시작해 `/home` 으로 옮긴다 (`lib/native/bundled-app.ts`).
 * 스택은 브라우저 history 를 쌓지 않는 단일 페이지로 동작하고, 뒤로가기는 앱바 뒤로 버튼·
 * SEED 스와이프(address-bar-history.ts)와 Android 시스템 뒤로가기(lib/native/system-back.ts)다.
 * 이 모듈은 `window` 를 쓰므로 클라이언트 전용으로만 불러온다 (`mobile-stack.tsx`).
 */
declare module "@stackflow/config" {
  interface Register {
    Tabs: TabsParams;
    AccountDetail: { id: string };
    /** 투자 계좌 추가. `portfolio` — 포트폴리오 계좌 탭에서 들어오면 만든 계좌를 그 포트폴리오에 연결한다. */
    AccountNew: { portfolio?: string };
    /** 모든 계좌를 합친 총 평가금액과 월별 총액 (홈 바텀시트 머리의 `›`). */
    TotalValue: Record<string, never>;
    /** 그달(`YYYY-MM`) 날짜별 총액 (총 평가금액의 달을 누르면). */
    TotalValueMonth: { month: string };
    /** 계좌의 그달(`YYYY-MM`) 기록 (계좌 "기록" 탭의 달을 누르면). */
    AccountRecordsMonth: { id: string; month: string };
    RebalancingNew: Record<string, never>;
    RebalancingDetail: { id: string };
    RebalancingPlan: { id: string };
    RebalancingSession: { id: string };
    RebalancingTrade: { id: string; taskId: string };
    PortfolioDetail: { id: string };
    /** `account` — 계좌 상세에서 들어오면 그 계좌를 골라 둔다. */
    PortfolioNew: { account?: string };
    PortfolioGoals: { id: string };
    PortfolioGoal: { id: string; goal: string };
    PortfolioGoalNew: { id: string };
    PortfolioGoalEdit: { id: string; goal: string };
    /** 포트폴리오의 그달(`YYYY-MM`) 기록 (포트폴리오 "기록" 탭의 달을 누르면). */
    PortfolioRecordsMonth: { id: string; month: string };
    /** 종목 탭의 종목 추가 (종목 → 비중, 화면 안의 step). */
    PortfolioStocksEdit: { id: string };
    /** 종목 탭의 비중 수정. */
    PortfolioWeightsEdit: { id: string };
    Profile: Record<string, never>;
    StorageMode: Record<string, never>;
    Theme: Record<string, never>;
    DataBackup: Record<string, never>;
    Notifications: Record<string, never>;
    NotificationInbox: Record<string, never>;
    NotificationInboxDelete: Record<string, never>;
    NotificationDriftSettings: Record<string, never>;
    DeleteAccount: Record<string, never>;
    /** 버전이 없으면 지금 시행 중인 버전. */
    Terms: { version?: string };
    Privacy: { version?: string };
    /** 연결하고 돌아오면 better-auth 가 붙인 결과 쿼리 (`lib/login-methods.ts`). */
    LoginMethods: LinkResultParams;
  }
}

/** 상세 URL 로 바로 들어와도 뒤로가기가 해당 탭 목록으로 가도록 아래에 깔 화면. */
function underTab(tab: TabKey) {
  return () => [{ activityName: "Tabs" as const, activityParams: tabParams(tab) }];
}

/** 포트폴리오의 하위 화면 (목표): 바로 들어와도 뒤로가기가 그 포트폴리오로 간다. */
function underPortfolio(params: { id?: string }) {
  return [
    ...underTab("portfolios")(),
    { activityName: "PortfolioDetail" as const, activityParams: { id: params.id ?? "" } },
  ];
}

/** 설정의 하위 화면: 바로 들어와도 뒤로가기가 설정 탭으로 간다. */
const underSettings = underTab("settings");

const config = defineConfig({
  activities: [
    {
      // 정적 경로(`total`)가 `:id` 보다 먼저 매칭된다 (history-sync 정렬). 홈에서 들어오는 화면이라 뒤로가기는 홈.
      name: "TotalValue",
      route: { path: "/accounts/total", defaultHistory: underTab("home") },
    },
    {
      // 그달 총액. 바로 들어와도 뒤로가기가 총 평가금액(월별)으로 간다.
      name: "TotalValueMonth",
      route: {
        path: "/accounts/total/:month",
        defaultHistory: () => [
          ...underTab("home")(),
          { activityName: "TotalValue" as const, activityParams: {} },
        ],
      },
    },
    {
      // 계좌의 그달 기록. 바로 들어와도 뒤로가기가 그 계좌로 간다.
      name: "AccountRecordsMonth",
      route: {
        path: "/accounts/:id/records/:month",
        defaultHistory: (params) => [
          ...underTab("accounts")(),
          { activityName: "AccountDetail" as const, activityParams: { id: params.id ?? "" } },
        ],
      },
    },
    {
      // 투자 계좌 추가 (유형 → 이름 → 종목 → 현금성 자산, 화면 안의 step). 정적 경로(`new`)가 `:id` 보다 먼저 매칭된다.
      name: "AccountNew",
      route: { path: "/accounts/new", defaultHistory: underTab("accounts") },
    },
    {
      name: "AccountDetail",
      route: { path: "/accounts/:id", defaultHistory: underTab("accounts") },
    },
    {
      name: "RebalancingNew",
      route: { path: "/rebalancing/new", defaultHistory: underTab("rebalancing") },
    },
    {
      // 계좌 리밸런싱 계산. 정적 경로(`new`)가 `:id` 보다 먼저 매칭된다 (history-sync 정렬).
      name: "RebalancingDetail",
      route: { path: "/rebalancing/:id", defaultHistory: underTab("rebalancing") },
    },
    {
      // 리밸런싱 2단계(거래 가능 금액·권장 매매). 바로 들어와도 뒤로가기가 1단계(현황)로 간다.
      name: "RebalancingPlan",
      route: {
        path: "/rebalancing/:id/plan",
        defaultHistory: (params) => [
          ...underTab("rebalancing")(),
          {
            activityName: "RebalancingDetail" as const,
            activityParams: { id: params.id ?? "" },
          },
        ],
      },
    },
    {
      name: "RebalancingSession",
      route: {
        path: "/rebalancing/sessions/:id",
        defaultHistory: underTab("rebalancing"),
      },
    },
    {
      // 매매 하나의 체결 수량·가격 입력. 바로 들어와도 뒤로가기가 그 리밸런싱으로 간다.
      name: "RebalancingTrade",
      route: {
        path: "/rebalancing/sessions/:id/trades/:taskId",
        defaultHistory: (params) => [
          ...underTab("rebalancing")(),
          {
            activityName: "RebalancingSession" as const,
            activityParams: { id: params.id ?? "" },
          },
        ],
      },
    },
    {
      // 목표 정하기 (식물 → 목표 금액 → 하고 싶은 일, 화면 안의 step). 정적 경로(`new`)가 `:goal` 보다 먼저 매칭된다 (history-sync 정렬).
      name: "PortfolioGoalNew",
      route: { path: "/portfolios/:id/goals/new", defaultHistory: underPortfolio },
    },
    {
      // 진행 중 목표의 목표 금액 고치기.
      name: "PortfolioGoalEdit",
      route: { path: "/portfolios/:id/goals/:goal/edit", defaultHistory: underPortfolio },
    },
    {
      // 포트폴리오의 지난 목표 목록 (목표 탭의 "지난 목표 보기").
      name: "PortfolioGoals",
      route: { path: "/portfolios/:id/goals", defaultHistory: underPortfolio },
    },
    {
      // 포트폴리오의 이룬 목표 하나. 바로 들어와도 뒤로가기가 그 포트폴리오로 간다.
      name: "PortfolioGoal",
      route: {
        path: "/portfolios/:id/goals/:goal",
        defaultHistory: underPortfolio,
      },
    },
    {
      // 포트폴리오의 그달 기록. 바로 들어와도 뒤로가기가 그 포트폴리오로 간다.
      name: "PortfolioRecordsMonth",
      route: { path: "/portfolios/:id/records/:month", defaultHistory: underPortfolio },
    },
    {
      // 종목 탭의 종목 추가 (종목 고르기 → 비중, 화면 안의 step). 바로 들어와도 뒤로가기가 그 포트폴리오로 간다.
      name: "PortfolioStocksEdit",
      route: { path: "/portfolios/:id/stocks", defaultHistory: underPortfolio },
    },
    {
      // 종목 탭의 비중 수정.
      name: "PortfolioWeightsEdit",
      route: { path: "/portfolios/:id/weights", defaultHistory: underPortfolio },
    },
    {
      // 포트폴리오 만들기 (이름 → 종목 비중 → 계좌, 화면 안의 step). 정적 경로(`new`)가 `:id` 보다 먼저 매칭된다.
      name: "PortfolioNew",
      route: { path: "/portfolios/new", defaultHistory: underTab("portfolios") },
    },
    {
      name: "PortfolioDetail",
      route: { path: "/portfolios/:id", defaultHistory: underTab("portfolios") },
    },
    {
      // 로그인 수단 연결은 제공자 화면을 다녀와 이 주소로 돌아온다 (`lib/login-methods.ts`).
      name: "LoginMethods",
      route: { path: "/settings/login-methods", defaultHistory: underSettings },
    },
    {
      name: "Profile",
      route: { path: "/settings/profile", defaultHistory: underSettings },
    },
    {
      name: "StorageMode",
      route: { path: "/settings/storage", defaultHistory: underSettings },
    },
    {
      name: "Theme",
      route: { path: "/settings/theme", defaultHistory: underSettings },
    },
    {
      name: "DataBackup",
      route: { path: "/settings/data", defaultHistory: underSettings },
    },
    {
      // 알림함 (루트 탭 앱바의 알림 벨). `/:tab` 보다 먼저 매칭된다.
      name: "NotificationInbox",
      route: { path: NOTIFICATION_INBOX_PATH, defaultHistory: underTab("home") },
    },
    {
      // 알림 지우기 (알림함 앱바의 휴지통). 바로 들어와도 뒤로가기가 알림함으로 간다.
      name: "NotificationInboxDelete",
      route: {
        path: NOTIFICATION_INBOX_DELETE_PATH,
        defaultHistory: () => [
          ...underTab("home")(),
          { activityName: "NotificationInbox" as const, activityParams: {} },
        ],
      },
    },
    {
      name: "NotificationDriftSettings",
      route: {
        path: NOTIFICATION_DRIFT_SETTINGS_PATH,
        defaultHistory: () => [
          ...underSettings(),
          { activityName: "Notifications" as const, activityParams: {} },
        ],
      },
    },
    {
      name: "Notifications",
      route: { path: NOTIFICATION_SETTINGS_PATH, defaultHistory: underSettings },
    },
    {
      name: "DeleteAccount",
      route: { path: "/settings/delete-account", defaultHistory: underSettings },
    },
    {
      // 이용약관·개인정보처리방침 (버전을 붙이면 그 버전). 사이트 `/terms`·`/privacy` 와 같은 본문.
      name: "Terms",
      route: { path: "/settings/terms(/:version)", defaultHistory: underSettings },
    },
    {
      name: "Privacy",
      route: { path: "/settings/privacy(/:version)", defaultHistory: underSettings },
    },
    {
      // `/<탭>` (설정 탭 `/settings` 포함). 더 긴 정적 경로(`/settings/theme` 등)는 따로 매칭된다. 모르는 탭은 홈으로 연다.
      name: "Tabs",
      route: {
        path: "/:tab",
        decode: (params) => tabParams(tabOf(params)),
        // history-sync 의 encode 타입은 모든 화면의 params 합이라 Tabs 의 params 로 좁힌다.
        encode: (params) => tabPath(params as TabsParams),
      },
    },
  ],
  transitionDuration: 350,
});

// 화면 밖(딥링크)에서 앱 경로로 화면을 열 수 있게 (`openAppPath`).
registerAppRoutes(config.activities);

export const { Stack, actions, stepActions } = stackflow({
  config,
  components: {
    Tabs: TabsActivity,
    AccountDetail: AccountDetailActivity,
    AccountNew: AccountNewActivity,
    TotalValue: TotalValueActivity,
    TotalValueMonth: TotalValueMonthActivity,
    AccountRecordsMonth: AccountRecordsMonthActivity,
    RebalancingNew: RebalancingNewActivity,
    RebalancingDetail: RebalancingDetailActivity,
    RebalancingPlan: RebalancingPlanActivity,
    RebalancingSession: RebalancingSessionActivity,
    RebalancingTrade: RebalancingTradeActivity,
    PortfolioDetail: PortfolioDetailActivity,
    PortfolioNew: PortfolioNewActivity,
    PortfolioGoals: PortfolioGoalsActivity,
    PortfolioGoal: PortfolioGoalActivity,
    PortfolioGoalNew: PortfolioGoalNewActivity,
    PortfolioGoalEdit: PortfolioGoalEditActivity,
    PortfolioRecordsMonth: PortfolioRecordsMonthActivity,
    PortfolioStocksEdit: PortfolioStocksEditActivity,
    PortfolioWeightsEdit: PortfolioWeightsEditActivity,
    LoginMethods: LoginMethodsActivity,
    Profile: ProfileActivity,
    StorageMode: StorageModeActivity,
    Theme: ThemeActivity,
    DataBackup: DataBackupActivity,
    Notifications: NotificationsActivity,
    NotificationInbox: NotificationInboxActivity,
    NotificationInboxDelete: NotificationInboxDeleteActivity,
    NotificationDriftSettings: NotificationDriftSettingsActivity,
    DeleteAccount: DeleteAccountActivity,
    Terms: TermsActivity,
    Privacy: PrivacyActivity,
  },
  plugins: [
    basicRendererPlugin(),
    // 테마는 기기에 맞춘다 (`<Stack initialContext={{ theme }} />`).
    seedPlugin(({ initialContext }) => ({
      theme: (initialContext as Partial<SeedPluginOptions> | undefined)?.theme ?? "cupertino",
    })),
    stackControlPlugin,
    historySyncPlugin({
      config,
      fallbackActivity: () => "Tabs",
      // 브라우저 history 를 쌓지 않는 메모리 history. URL 은 주소창에만 반영 (address-bar-history.ts).
      history: createAddressBarHistory(),
    }),
  ],
});
