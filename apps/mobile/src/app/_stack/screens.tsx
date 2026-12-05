import { Activity, type ReactNode, useEffect, useState } from "react";
import { ErrorBoundary } from "@mobile/components/error-boundary";
import { AppTabBar, TAB_BAR_CONTENT_INSET } from "@mobile/components/mobile/app-tab-bar";
import { BottomActionSlotContext } from "@mobile/components/mobile/bottom-action";
import { HeaderActionSlotContext } from "@mobile/components/mobile/header-action";
import { OtaBetaBadge } from "@mobile/components/mobile/ota-beta-badge";
import { NotificationBell } from "@mobile/features/notifications/components/notification-bell";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { notificationsSupported } from "@mobile/lib/native/dev-notifications";
import type { TabBarItem } from "@mobile/lib/native/tab-bar";
import {
  AppBar,
  AppBarBackButton,
  AppBarLeft,
  AppBarMain,
  AppBarRight,
} from "@mobile/seed-design/ui/app-bar";
import { AppScreen, AppScreenContent } from "@mobile/seed-design/ui/app-screen";
import { VStack } from "@seed-design/react";
import { AppBar as SeedAppBar } from "@seed-design/stackflow";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow } from "@stackflow/react";
import { guardLeave, stepBack, switchTab } from "./stack-control";
import { TAB_KEYS, type TabKey } from "./tabs";

type Tab = TabBarItem & { key: TabKey };

/** 하단 탭. 그릴 때마다 만든다 — 카탈로그 문구(`m`)는 받은 지금 문구로 바뀐다 (`lib/live-copy.ts`). */
function tabItems(): Tab[] {
  return [
    { key: "home", label: m.home_tab_label(), icon: "house" },
    { key: "portfolios", label: m.portfolios_tab_label(), icon: "barchart" },
    { key: "rebalancing", label: m.rebalancing_tab_label(), icon: "arrows" },
    { key: "accounts", label: m.accounts_tab_label(), icon: "linechart" },
    { key: "settings", label: m.settings_tab_label(), icon: "person" },
  ];
}

/** 앱바 제목. 설정 탭은 제목 없이 둔다 (맨 위 프로필 카드가 그 자리다). */
const TITLES: Partial<Record<TabKey, string>> = { settings: "" };

function tabTitle(tabs: readonly Tab[], key: TabKey): string {
  return TITLES[key] ?? tabs.find((tab) => tab.key === key)?.label ?? m.common_app_name();
}

interface TabsScreenProps {
  current: TabKey;
  screens: Record<TabKey, ReactNode>;
  /**
   * 화면 높이에 맞춰 스스로 스크롤하는 탭 (정원 홈: 위는 고정 높이 정원, 아래만 스크롤). 이 탭들은
   * 바깥에서 스크롤하지 않고 세로 flex 로 채운다.
   */
  fixedHeight?: readonly TabKey[];
  /** 카드 섹션을 회색 바탕에 얹는 탭 (설정 메뉴). */
  basement?: readonly TabKey[];
}

/**
 * 하단 탭 화면 5개 (홈·포트폴리오·리밸런싱·자산(계좌)·설정). 한 번 연 탭은 숨겨도 화면(스크롤·입력)이 남는다 — 숨은 탭은 `<Activity>` 가
 * effect 를 멈춰 시세 갱신·store 구독이 돌지 않고, 다시 보일 때 최신 값으로 그린다.
 *
 * 스택 맨 아래(루트)일 때는 SEED "Root Top Navigation" 처럼 앱바 제목을 왼쪽에 두고 오른쪽에 알림 벨(앱에서만,
 * → 알림함)을, 아래에 하단 탭바를 둔다 (마지막 탭 "내 정보" 가 설정 메뉴). 다른 화면에서 push 된 경우
 * (예: 리밸런싱 상세 → 포트폴리오)는 일반 상세처럼 뒤로가기와 가운데 제목을 단다.
 *
 * 화면 전환·스와이프는 activity 마다 첫 번째 레이어만 움직이므로, 레이어(AppScreenContent)는
 * 하나만 두고 그 안에서 탭마다 따로 스크롤한다.
 */
export function TabsScreen({ current, screens, fixedHeight = [], basement = [] }: TabsScreenProps) {
  useCopyVersion();
  const tabs = tabItems();
  const { isRoot, isTop } = useActivity();
  const [opened, setOpened] = useState<readonly TabKey[]>([current]);
  if (!opened.includes(current)) setOpened([...opened, current]);
  const { push } = useFlow();
  // 하단 탭바(홈 인디케이터 포함)만큼 여백.
  const bottomInset = isRoot ? TAB_BAR_CONTENT_INSET : "var(--seed-safe-area-bottom)";
  // 알림은 네이티브 앱에서만 받는다 (dev 서버 브라우저는 흉내, `notificationsSupported`). 마운트 뒤에 읽는다.
  const [showBell, setShowBell] = useState(false);
  useEffect(() => setShowBell(notificationsSupported(window.navigator.userAgent)), []);

  return (
    <AppScreen>
      <AppBar>
        {isRoot ? (
          // 루트 탭: 제목 왼쪽 정렬 (SEED 의 android 배치를 제목에만 쓴다).
          <AppBarMain title={tabTitle(tabs, current)} theme="android" />
        ) : (
          <>
            <AppBarLeft>
              <AppBarBackButton />
            </AppBarLeft>
            <AppBarMain title={tabTitle(tabs, current)} />
          </>
        )}
        <AppBarRight>
          {/* OTA beta 채널인 동안 모든 앱바에 (production·웹은 없다). */}
          <OtaBetaBadge />
          {isRoot && showBell && <NotificationBell onClick={() => push("NotificationInbox", {})} />}
        </AppBarRight>
      </AppBar>
      <AppScreenContent style={{ overflowY: "hidden" }}>
        {TAB_KEYS.filter((key) => opened.includes(key)).map((key) => (
          <Activity key={key} mode={key === current ? "visible" : "hidden"}>
            {fixedHeight.includes(key) ? (
              <div className="flex h-full flex-col" style={{ paddingBottom: bottomInset }}>
                <ErrorBoundary scope="screen">{screens[key]}</ErrorBoundary>
              </div>
            ) : (
              <div
                className={`h-full overflow-y-auto [&::-webkit-scrollbar]:hidden ${basement.includes(key) ? "bg-bg-layer-basement" : ""}`}
              >
                <div style={{ paddingBottom: bottomInset }}>
                  <ErrorBoundary scope="screen">{screens[key]}</ErrorBoundary>
                </div>
              </div>
            )}
          </Activity>
        ))}
      </AppScreenContent>
      {isRoot && (
        <AppTabBar
          items={tabs}
          current={current}
          active={isTop}
          onSelect={(key) => {
            const tab = tabs.find((t) => t.key === key);
            if (tab) switchTab(tab.key);
          }}
        />
      )}
    </AppScreen>
  );
}

interface DetailScreenProps {
  title: string;
  /** 제목 아래 보조 텍스트 (계좌 유형) */
  subtitle?: string;
  /** 카드 섹션을 얹는 회색 바탕 (설정 메뉴). */
  basement?: boolean;
  /** 있으면 당겨서 새로고침 (SEED Pull To Refresh) — 끝날 때까지 표시가 돈다. */
  onRefresh?: () => Promise<void>;
  /** 뒤로 스와이프를 끈다 — 닫기 전에 묻는 화면(`setLeaveGuard`)은 스와이프가 묻지 않고 닫아 버리기 때문. */
  preventSwipeBack?: boolean;
  children: ReactNode;
}

/**
 * 상세 화면 (push). 오른쪽 앱바 버튼("수정" 등)은 화면 안쪽에서 `<HeaderAction>` 으로
 * 넣는다 — 버튼이 여는 시트 상태가 화면 컴포넌트에 남아 있어야 해서 portal 슬롯을 쓴다.
 */
export function DetailScreen({
  title,
  subtitle,
  basement = false,
  onRefresh,
  preventSwipeBack,
  children,
}: DetailScreenProps) {
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);
  const [bottomSlot, setBottomSlot] = useState<HTMLElement | null>(null);

  return (
    <AppScreen preventSwipeBack={preventSwipeBack}>
      <AppBar>
        <AppBarLeft>
          {/* 단계가 있는 화면(목표 정하기)은 화면을 닫기 전에 이전 단계로, 닫기 전에 물을 것이 있으면 묻는다. */}
          <AppBarBackButton
            onClick={(e) => {
              if (stepBack() || guardLeave()) e.preventDefault();
            }}
          />
        </AppBarLeft>
        <SeedAppBar.Main layout={subtitle ? "withSubtitle" : "titleOnly"}>
          <VStack overflowX="auto">
            <SeedAppBar.Title>{title}</SeedAppBar.Title>
            {subtitle ? <SeedAppBar.Subtitle>{subtitle}</SeedAppBar.Subtitle> : null}
          </VStack>
        </SeedAppBar.Main>
        <AppBarRight>
          <OtaBetaBadge />
          <div ref={setActionSlot} className="flex items-center" />
        </AppBarRight>
      </AppBar>
      <AppScreenContent ptr={onRefresh !== undefined} onPtrRefresh={onRefresh}>
        <HeaderActionSlotContext.Provider value={actionSlot}>
          <BottomActionSlotContext.Provider value={bottomSlot}>
            <div
              className={`group flex min-h-full flex-col ${basement ? "bg-bg-layer-basement" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <ErrorBoundary scope="screen">{children}</ErrorBoundary>
              </div>
              {/* 비어 있으면 안전 영역 여백만, 입력 중에는 키보드 위를 가리지 않게 고정하지 않는다 (키보드가 없는
                  체크박스·라디오는 눌러도 고정한다 — 알림함 편집). */}
              <div
                ref={setBottomSlot}
                className={`bg-bg-layer-default sticky bottom-0 z-10 empty:static group-has-[input:not([type=checkbox]):not([type=radio]):focus]:static ${basement ? "empty:bg-transparent" : ""}`}
                style={{ paddingBottom: "var(--seed-safe-area-bottom)" }}
              />
            </div>
          </BottomActionSlotContext.Provider>
        </HeaderActionSlotContext.Provider>
      </AppScreenContent>
    </AppScreen>
  );
}
