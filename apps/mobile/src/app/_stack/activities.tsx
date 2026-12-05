import { type ReactNode, useCallback } from "react";
import { LegalDocumentView } from "@mobile/components/legal-document-view";
import { BiometricLoginOffer } from "@mobile/components/mobile/biometric-login";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { LegalNoticeBanner } from "@mobile/components/mobile/legal-notice-banner";
import { ProfileEditor } from "@mobile/components/mobile/profile-menu";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { NotificationInbox } from "@mobile/features/notifications/components/notification-inbox";
import { NotificationInboxDelete } from "@mobile/features/notifications/components/notification-inbox-delete";
import { useNotificationInboxStore } from "@mobile/features/notifications/stores/notification-inbox-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { sessionAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { type LegalDocumentId, legalDocumentTitle } from "@mobile/lib/legal-documents";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";
import { isYearMonth } from "@seedbook/domain/v1/value-record";
import {
  type StaticActivityComponentType,
  useActivity,
  useFlow,
  useStepFlow,
} from "@stackflow/react";
import { InvestmentMobile } from "../accounts/_components/investment-mobile";
import { AccountDetailMobile } from "../accounts/[id]/_components/account-detail-mobile";
import { AccountRecordsMonthMobile } from "../accounts/[id]/records/[month]/_components/value-records-month";
import { AccountNewMobile } from "../accounts/new/_components/account-new-mobile";
import { monthLabel, TotalValueMobile } from "../accounts/total/_components/total-value-mobile";
import { TotalValueMonthMobile } from "../accounts/total/[month]/_components/total-value-month-mobile";
import { HomeMobile } from "../home/_components/home-mobile";
import { PortfolioListMobile } from "../portfolios/_components/portfolio-list-mobile";
import {
  PortfolioStocksEditMobile,
  PortfolioWeightsEditMobile,
} from "../portfolios/[id]/_components/portfolio-allocations-edit-mobile";
import { PortfolioDetailMobile } from "../portfolios/[id]/_components/portfolio-detail-mobile";
import {
  PortfolioGoalEditMobile,
  PortfolioGoalNewMobile,
} from "../portfolios/[id]/goals/_components/goal-form-mobile";
import { PastGoalsMobile } from "../portfolios/[id]/goals/_components/past-goals-mobile";
import { PortfolioGoalMobile } from "../portfolios/[id]/goals/_components/portfolio-goal-mobile";
import { PortfolioRecordsMonthMobile } from "../portfolios/[id]/records/[month]/_components/portfolio-records-month-mobile";
import { PortfolioNewMobile } from "../portfolios/new/_components/portfolio-new-mobile";
import { RebalancingHomeMobile } from "../rebalancing/_components/rebalancing-home-mobile";
import { RebalancingListMobile } from "../rebalancing/_components/rebalancing-list-mobile";
import { RebalancingDetailMobile } from "../rebalancing/[id]/_components/rebalancing-detail-mobile";
import { RebalancingSessionMobile } from "../rebalancing/sessions/[id]/_components/rebalancing-session-mobile";
import { TradeEntryMobile } from "../rebalancing/sessions/[id]/_components/trade-entry-mobile";
import { DataBackupMobile } from "../settings/_components/data-backup-mobile";
import { DeleteAccountMobile } from "../settings/_components/delete-account-mobile";
import { DriftNotificationSettingsMobile } from "../settings/_components/drift-notification-settings-mobile";
import { LoginMethodsMobile } from "../settings/_components/login-methods-mobile";
import { NotificationSettingsMobile } from "../settings/_components/notification-settings-mobile";
import { SettingsMenuMobile } from "../settings/_components/settings-menu-mobile";
import { StorageModeMobile } from "../settings/_components/storage-mode-mobile";
import { ThemeSettingsMobile } from "../settings/_components/theme-settings-mobile";
import { legalActivityOf } from "./legal-activity";
import { DetailScreen, TabsScreen } from "./screens";
import { type TabKey, type TabsParams, tabOf } from "./tabs";

/** 탭마다 같은 엘리먼트를 써서, 탭을 바꿀 때 다른 탭 화면이 다시 그려지지 않게 한다. */
const TAB_SCREENS: Record<TabKey, ReactNode> = {
  home: (
    <>
      <LegalNoticeBanner />
      <HomeMobile />
      {/* 가입(약관·닉네임·저장 방식)을 마치고 홈이 보일 때 한 번, 생체 인증을 쓸지 묻는다 (네이티브 앱). */}
      <BiometricLoginOffer />
    </>
  ),
  accounts: <InvestmentMobile />,
  rebalancing: <RebalancingHomeMobile />,
  portfolios: <PortfolioListMobile />,
  // 프로필 카드 + 앱·데이터·계정·정보. 하위 설정은 이 탭 위에 쌓인다.
  settings: <SettingsMenuMobile />,
};

/** 정원 홈은 위쪽 정원 창을 고정하고 아래 목록만 스크롤한다. */
const FIXED_HEIGHT_TABS: readonly TabKey[] = ["home"];

/** 설정 메뉴는 카드 섹션을 회색 바탕에 얹는다. */
const BASEMENT_TABS: readonly TabKey[] = ["settings"];

export function TabsActivity({ params }: { params: TabsParams }) {
  return (
    <TabsScreen
      current={tabOf(params)}
      screens={TAB_SCREENS}
      fixedHeight={FIXED_HEIGHT_TABS}
      basement={BASEMENT_TABS}
    />
  );
}

/** 새 리밸런싱: 계좌를 골라 계좌 리밸런싱 계산(`RebalancingDetail`)으로 들어간다. */
export const RebalancingNewActivity: StaticActivityComponentType<"RebalancingNew"> = () => {
  useCopyVersion();
  return (
    <DetailScreen title={m.rebalancing_new_screen_title()}>
      <RebalancingListMobile />
    </DetailScreen>
  );
};

/** 계좌 상세와 리밸런싱 상세는 계좌 단위라 같은 제목(계좌명·유형)을 쓴다. */
function AccountScreen({ id, children }: { id: string; children: ReactNode }) {
  useCopyVersion();
  // 계좌 객체 자체를 고른다 (새 객체를 만들지 않아 리렌더가 안정적).
  const account = useInvestmentStore((s) => s.investments.find((inv) => inv.id === id));
  const title = account?.accountName || m.accounts_detail_title_fallback();
  const kind = account ? accountKindLabel(account.country, account.accountKind) : undefined;
  return (
    // 이름이 계좌 종류와 같으면("ISA 계좌") 부제가 제목을 되풀이하니 숨긴다.
    <DetailScreen title={title} subtitle={kind === title ? undefined : kind}>
      {children}
    </DetailScreen>
  );
}

// 함수 선언 + 명시 props 타입: `StaticActivityComponentType` 화살표 함수는
// eslint react/prop-types 가 props 타입을 읽지 못한다.
type DetailActivityProps = { params: { id: string } };

export function AccountDetailActivity({ params }: DetailActivityProps) {
  return (
    <AccountScreen id={params.id}>
      <AccountDetailMobile id={params.id} />
    </AccountScreen>
  );
}

/** 투자 계좌 추가 (유형 → 이름 → 종목 → 현금성 자산). */
export function AccountNewActivity({ params }: { params: { portfolio?: string } }) {
  useCopyVersion();
  // 첫 단계에서 나갈 때 "그만둘까요?" 를 묻는다 — 스와이프는 묻지 않고 닫아 버리니 끈다.
  return (
    <DetailScreen title={m.accounts_new_title()} preventSwipeBack>
      <AccountNewMobile portfolioId={params.portfolio ?? null} />
    </DetailScreen>
  );
}

/** 모든 계좌를 합친 총 평가금액과 월별 총액. */
export const TotalValueActivity: StaticActivityComponentType<"TotalValue"> = () => {
  useCopyVersion();
  return (
    <DetailScreen title={m.accounts_overview_title()}>
      <TotalValueMobile />
    </DetailScreen>
  );
};

/**
 * 그달 기록 화면 (총액·계좌·포트폴리오 공통): 제목은 그달, 부제는 무엇의 기록인지. 주소의 달이 `YYYY-MM` 이 아니면
 * 기록이 없다는 한 줄만.
 */
function MonthScreen({
  month,
  subtitle,
  children,
}: {
  month: string;
  subtitle: string;
  children: ReactNode;
}) {
  useCopyVersion();
  const valid = isYearMonth(month);
  return (
    <DetailScreen
      title={valid ? monthLabel(month) : subtitle}
      subtitle={valid ? subtitle : undefined}
    >
      {valid ? children : <EmptyLine>{m.accounts_records_empty()}</EmptyLine>}
    </DetailScreen>
  );
}

/** 총 평가금액 → 그달 날짜별 총액. */
export function TotalValueMonthActivity({ params }: { params: { month: string } }) {
  useCopyVersion();
  return (
    <MonthScreen month={params.month} subtitle={m.accounts_total_title()}>
      <TotalValueMonthMobile month={params.month} />
    </MonthScreen>
  );
}

/** 계좌 "기록" 탭 → 그달 기록. */
export function AccountRecordsMonthActivity({ params }: { params: { id: string; month: string } }) {
  useCopyVersion();
  const account = useInvestmentStore((s) => s.investments.find((inv) => inv.id === params.id));
  return (
    <MonthScreen
      month={params.month}
      subtitle={account?.accountName || m.accounts_detail_title_fallback()}
    >
      <AccountRecordsMonthMobile id={params.id} month={params.month} />
    </MonthScreen>
  );
}

/** 포트폴리오 "기록" 탭 → 그달 기록. */
export function PortfolioRecordsMonthActivity({
  params,
}: {
  params: { id: string; month: string };
}) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <MonthScreen month={params.month} subtitle={portfolio?.name ?? ""}>
      <PortfolioRecordsMonthMobile id={params.id} month={params.month} />
    </MonthScreen>
  );
}

export function RebalancingDetailActivity({ params }: DetailActivityProps) {
  return (
    <AccountScreen id={params.id}>
      <RebalancingDetailMobile id={params.id} />
    </AccountScreen>
  );
}

/** 리밸런싱 2단계: 거래 가능 금액과 권장 매매. 1단계(`RebalancingDetail`) 위에 쌓인다. */
export function RebalancingPlanActivity({ params }: DetailActivityProps) {
  return (
    <AccountScreen id={params.id}>
      <RebalancingDetailMobile id={params.id} step="plan" />
    </AccountScreen>
  );
}

export function RebalancingSessionActivity({ params }: DetailActivityProps) {
  useCopyVersion();
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === params.id));
  const sessionAccountEntry = session ? sessionAccount(session) : null;
  const account = useInvestmentStore((s) =>
    sessionAccountEntry
      ? s.investments.find((inv) => inv.id === sessionAccountEntry.accountId)
      : undefined
  );
  return (
    // 작업 화면에서는 포트폴리오 이름 없이 계좌만 — 할 일에 집중한다.
    <DetailScreen
      title={
        account?.accountName ||
        sessionAccountEntry?.accountName ||
        m.rebalancing_session_title_fallback()
      }
    >
      <RebalancingSessionMobile id={params.id} />
    </DetailScreen>
  );
}

/** 리밸런싱 매매 하나의 체결 수량·가격 입력. 제목은 종목명, 부제는 계좌. */
export function RebalancingTradeActivity({ params }: { params: { id: string; taskId: string } }) {
  useCopyVersion();
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === params.id));
  const task = session?.tasks.find((t) => t.id === params.taskId);
  const sessionAccountEntry = session ? sessionAccount(session) : null;
  const account = useInvestmentStore((s) =>
    sessionAccountEntry
      ? s.investments.find((inv) => inv.id === sessionAccountEntry.accountId)
      : undefined
  );
  return (
    <DetailScreen
      title={task ? task.name || task.ticker : m.rebalancing_trade_title_fallback()}
      subtitle={account?.accountName || sessionAccountEntry?.accountName}
    >
      <TradeEntryMobile sessionId={params.id} taskId={params.taskId} />
    </DetailScreen>
  );
}

export function PortfolioDetailActivity({ params }: DetailActivityProps) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen title={portfolio?.name || m.portfolios_detail_title_fallback()}>
      <PortfolioDetailMobile id={params.id} />
    </DetailScreen>
  );
}

/** 포트폴리오 만들기 (홈·포트폴리오 목록·계좌 상세). 만들면 포트폴리오 상세로 바뀐다. */
export function PortfolioNewActivity({ params }: { params: { account?: string } }) {
  useCopyVersion();
  // 첫 단계에서 나갈 때 "그만둘까요?" 를 묻는다 — 스와이프는 묻지 않고 닫아 버리니 끈다.
  return (
    <DetailScreen title={m.portfolios_new_title()} preventSwipeBack>
      <PortfolioNewMobile accountId={params.account ?? null} />
    </DetailScreen>
  );
}

/** 포트폴리오 종목 탭 → 종목 추가 (종목 → 비중). 저장하면 닫는다. 고친 것이 있으면 나갈 때 묻는다. */
export function PortfolioStocksEditActivity({ params }: { params: { id: string } }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen
      title={m.portfolios_detail_stocks_add()}
      subtitle={portfolio?.name || undefined}
      preventSwipeBack
    >
      <PortfolioStocksEditMobile id={params.id} />
    </DetailScreen>
  );
}

/** 포트폴리오 종목 탭 → 비중 수정. 저장하면 닫는다. */
export function PortfolioWeightsEditActivity({ params }: { params: { id: string } }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen
      title={m.portfolios_weights_edit()}
      subtitle={portfolio?.name || undefined}
      preventSwipeBack
    >
      <PortfolioWeightsEditMobile id={params.id} />
    </DetailScreen>
  );
}

/** 포트폴리오 목표 탭 → 지난 목표 보기: 수확한 목표 목록. */
export function PortfolioGoalsActivity({ params }: { params: { id: string } }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen title={m.portfolios_past_goals_title()} subtitle={portfolio?.name || undefined}>
      <PastGoalsMobile id={params.id} />
    </DetailScreen>
  );
}

/** 지난 목표 목록 → 목표 하나. */
export function PortfolioGoalActivity({ params }: { params: { id: string; goal: string } }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen title={m.portfolios_goal_screen_title()} subtitle={portfolio?.name || undefined}>
      <PortfolioGoalMobile id={params.id} goalKey={params.goal} />
    </DetailScreen>
  );
}

/** 포트폴리오 목표 탭 → 목표 정하기 (처음이든 목표를 이룬 뒤든 같다). 정하면 닫는다. */
export function PortfolioGoalNewActivity({ params }: { params: { id: string } }) {
  useCopyVersion();
  // 포트폴리오 이름은 두지 않는다 — 포트폴리오 화면에서 바로 들어와 어느 것인지 안다.
  return (
    <DetailScreen title={m.portfolios_goal_new_title()}>
      <PortfolioGoalNewMobile id={params.id} />
    </DetailScreen>
  );
}

/** 포트폴리오 목표 탭 → 목표 금액 고치기. 저장하면 닫는다. */
export function PortfolioGoalEditActivity({ params }: { params: { id: string; goal: string } }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === params.id));
  return (
    <DetailScreen title={m.portfolios_goal_amount()} subtitle={portfolio?.name || undefined}>
      <PortfolioGoalEditMobile id={params.id} goalKey={params.goal} />
    </DetailScreen>
  );
}

/** 설정 → 프로필 카드: 아바타·닉네임 편집. 저장하면 닫는다. */
export function ProfileActivity() {
  useCopyVersion();
  const { pop } = useFlow();
  return (
    <DetailScreen title={m.settings_profile_title()}>
      <ProfileEditor onSaved={() => pop()} />
    </DetailScreen>
  );
}

/**
 * 설정 → 이용약관 · 개인정보처리방침 (홈의 개정 안내 "자세히 보기" 도 여기로 push). 사이트 페이지
 * (`/terms`) 로 나가지 않고 스택 화면으로 열어 다른 설정 화면처럼 뒤로가기·스와이프로 돌아온다.
 * 다른 버전·본문 안 약관 링크는 그 문서 화면을 push.
 */
function LegalDocumentScreen({
  document,
  version,
}: {
  document: LegalDocumentId;
  version?: string;
}) {
  useCopyVersion();
  const { push } = useFlow();
  const title = legalDocumentTitle(document);
  return (
    <DetailScreen title={title}>
      <LegalDocumentView
        document={document}
        version={version}
        onOpen={(target) =>
          push(legalActivityOf(target.document), target.version ? { version: target.version } : {})
        }
      />
    </DetailScreen>
  );
}

export function TermsActivity({ params }: { params: { version?: string } }) {
  return <LegalDocumentScreen document="terms" version={params.version} />;
}

export function PrivacyActivity({ params }: { params: { version?: string } }) {
  return <LegalDocumentScreen document="privacy" version={params.version} />;
}

/** 설정 → 저장 위치 (이 기기 / 클라우드). */
export function StorageModeActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.settings_menu_storage_title()}>
      <StorageModeMobile />
    </DetailScreen>
  );
}

/** 설정 → 화면 모드 (기기 설정에 맞추기·밝게·어둡게). */
export function ThemeActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.settings_theme_title()}>
      <ThemeSettingsMobile />
    </DetailScreen>
  );
}

/** 설정 → 백업. 다른 앱에서 연 백업 파일은 맨 위 화면만 받는다 (`AppLinkRunner`). */
export function DataBackupActivity() {
  useCopyVersion();
  const { isTop } = useActivity();
  return (
    <DetailScreen title={m.settings_menu_backup_title()}>
      <DataBackupMobile takesOpenedFile={isTop} />
    </DetailScreen>
  );
}

/** 설정 → 알림 (알림함의 톱니바퀴도 여기로). */
export function NotificationsActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.settings_notifications_title()}>
      <NotificationSettingsMobile />
    </DetailScreen>
  );
}

/** 설정 → 탈퇴하기. */
export function DeleteAccountActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.settings_menu_delete_account()}>
      <DeleteAccountMobile />
    </DetailScreen>
  );
}

/** 설정 → 로그인 수단 (카카오·Apple 연결·해제). */
export const LoginMethodsActivity: StaticActivityComponentType<"LoginMethods"> = ({ params }) => {
  useCopyVersion();
  // 같은 화면에서 params 만 비워 주소의 결과 쿼리를 지운다 (다시 그려지지 않는다).
  const { replaceStep } = useStepFlow("LoginMethods");
  const clearReturnParams = useCallback(() => replaceStep({}), [replaceStep]);
  return (
    <DetailScreen title={m.settings_menu_login_methods_title()}>
      <LoginMethodsMobile returnParams={params} onReturnParamsShown={clearReturnParams} />
    </DetailScreen>
  );
};

/** 알림함 (루트 탭 앱바의 알림 벨). */
export function NotificationInboxActivity() {
  useCopyVersion();
  return (
    <DetailScreen
      title={m.home_notifications_title()}
      onRefresh={() => useNotificationInboxStore.getState().load()}
    >
      <NotificationInbox />
    </DetailScreen>
  );
}

/** 알림 지우기 (알림함 앱바의 휴지통). */
export function NotificationInboxDeleteActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.home_notifications_delete_title()}>
      <NotificationInboxDelete />
    </DetailScreen>
  );
}

/** 알림 설정 → 포트폴리오 → 알림 기준. */
export function NotificationDriftSettingsActivity() {
  useCopyVersion();
  return (
    <DetailScreen title={m.settings_notifications_drift_rule_title()}>
      <DriftNotificationSettingsMobile />
    </DetailScreen>
  );
}
