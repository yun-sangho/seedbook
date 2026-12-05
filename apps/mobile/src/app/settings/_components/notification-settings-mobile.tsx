import { type ReactNode, useEffect, useId, useState } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { NOTIFICATIONS_CHANGED_EVENT } from "@mobile/features/notifications/components/notification-runner";
import {
  syncNotificationSettings,
  useNotificationSettingsStore,
} from "@mobile/features/notifications/stores/notification-settings-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  type NotificationPermission,
  notificationPermission,
  openAppSettings,
  requestNotificationPermission,
} from "@mobile/lib/native/notifications";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { Icon } from "@seed-design/react";
import { isIosAppUserAgent } from "@seedbook/domain/app-routes";
import { m } from "@seedbook/domain/copy";
import {
  driftRepeatLabel,
  QUIET_END_HOUR,
  QUIET_START_HOUR,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";
import type { StorageMode } from "@seedbook/domain/storage-mode";
import { useFlow } from "@stackflow/react";
import { LiveCardSettingsSection } from "./live-card-settings-section";

const chevron = <Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />;

function usePermission() {
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  useEffect(() => {
    let cancelled = false;
    const read = () =>
      void notificationPermission().then((value) => {
        if (!cancelled) setPermission(value);
      });
    read();
    // 설정 앱에서 바꾸고 돌아올 수 있다.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") read();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);
  return [permission, setPermission] as const;
}

/**
 * 알림 종류 하나의 묶음 — SEED List 가이드의 "List Header 로 묶어서 사용하기" (제목 + 그 종류의 설정 목록).
 */
function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="pt-x4">
      <ListHeader id={titleId} variant="boldSolid">
        {title}
      </ListHeader>
      <List>{children}</List>
    </section>
  );
}

/**
 * 설정 → 알림. 이 기기에만 저장하면(local 모드) 알림은 알림함에만 쌓인다 — 공지는 알림함에서 보고, 목표·포트폴리오·
 * 리밸런싱 알림은 클라우드 저장에서만 받는다는 안내와 저장 위치로 가는 길만 보인다 (알림 권한을 묻지 않는다).
 * 클라우드 저장이면 공지 푸시(끌 수 없다 — 휴대폰 알림 권한으로만)와 아래 자산 알림을 받는다.
 * 목표·포트폴리오·리밸런싱 묶음(List Header)마다 켜고 끄는 스위치를 두고, 포트폴리오(비중 이탈) 묶음에는 "알림 기준"
 * 한 줄(요약)을 함께 둔다 — 비중 이탈은 벗어난 날 바로 알리고, 그 줄이 여는 "알림 기준" 화면
 * (`drift-notification-settings-mobile.tsx`)에서 계속 벗어나 있으면 다시 받을지와 포트폴리오별 받기를 고른다. 비중 알림을 켜면 모든 포트폴리오를 받는다. 종류별 켜기는 알림함과 푸시
 * 모두에 적용하므로 휴대폰에서 알림을 막아도 스위치는 그대로 쓸 수 있다 (막으면 알림함에만 쌓인다고 알리고,
 * iOS 앱에서는 휴대폰 설정으로 가는 링크를 단다). 알림은 서버가 평일 장 마감 뒤 판단해 보내고, 설정은 계정에 하나라 모든 기기에 같이 적용된다.
 */
export function NotificationSettingsMobile() {
  useCopyVersion();
  const { push } = useFlow();
  const settings = useNotificationSettingsStore();
  const [permission, setPermission] = usePermission();
  const [storageMode, setStorageMode] = useState<StorageMode | null>(null);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  useEffect(() => {
    const mode = getStorageMode();
    setStorageMode(mode);
    if (mode === "cloud") void syncNotificationSettings();
  }, []);

  if (storageMode === null) return null;

  // local 모드는 알림함에만 쌓는다 — 알림 권한을 묻지 않고 기기를 푸시에 등록하지 않는다 (`notification-runner.tsx`).
  if (storageMode === "local") {
    return (
      <div className="pb-x6">
        <div className="px-x4 pt-x4">
          <Callout
            tone="informative"
            description={m.settings_notifications_local_assets_notice()}
          />
        </div>
        <List>
          <ListButtonItem
            title={m.settings_notifications_change_storage()}
            detail={m.settings_storage_local_title()}
            onClick={() => push("StorageMode", {})}
          />
        </List>
        {/* 진행 카드는 기기에서만 그리므로 저장 위치와 상관없이 쓴다. */}
        <LiveCardSettingsSection />
      </div>
    );
  }

  const enable = async () => {
    const granted = await requestNotificationPermission();
    setPermission(granted ? "granted" : "denied");
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  };

  const canOpenPhoneSettings = isIosAppUserAgent(window.navigator.userAgent);
  const permissionBlocks = (
    <>
      {permission === "unavailable" && (
        <div className="px-x4 pt-x4">
          <Callout tone="informative" description={m.settings_notifications_app_only()} />
        </div>
      )}
      {permission === "denied" && (
        <div className="px-x4 pt-x4">
          <Callout
            tone="warning"
            description={
              canOpenPhoneSettings
                ? m.settings_notifications_blocked_in_app_inbox()
                : m.settings_notifications_blocked_inbox()
            }
            linkProps={
              canOpenPhoneSettings
                ? {
                    children: m.settings_notifications_open_phone_settings(),
                    onClick: () => void openAppSettings(),
                  }
                : undefined
            }
          />
        </div>
      )}
      {permission === "prompt" && (
        <List>
          <ListButtonItem
            title={m.settings_notifications_enable_title()}
            detail={m.settings_notifications_enable_detail()}
            onClick={() => void enable()}
          />
        </List>
      )}
    </>
  );

  const muted = new Set(settings.mutedPortfolioIds);
  const notifiedCount = portfolios.filter((p) => !muted.has(p.id)).length;
  const driftSummary = [
    driftRepeatLabel(settings.driftRepeat),
    portfolios.length > 0
      ? m.settings_notifications_drift_portfolio_count({
          total: portfolios.length,
          notified: notifiedCount,
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="pb-x6">
      {permissionBlocks}
      <SettingsSection title={m.settings_notifications_goal_section()}>
        <ListSwitchItem
          suffix={<Switchmark />}
          title={m.settings_notifications_goal_title()}
          detail={m.settings_notifications_goal_detail()}
          checked={settings.goal}
          onCheckedChange={(goal) => settings.update({ goal })}
        />
      </SettingsSection>
      <SettingsSection title={m.settings_notifications_drift_section()}>
        <ListSwitchItem
          suffix={<Switchmark />}
          title={m.settings_notifications_drift_title()}
          detail={m.settings_notifications_drift_detail()}
          checked={settings.drift}
          // 켜면 모든 포트폴리오를 다시 받는다 (포트폴리오별로 끈 것은 켠 뒤에 다시 고른다).
          onCheckedChange={(drift) =>
            settings.update(drift ? { drift, mutedPortfolioIds: [] } : { drift })
          }
        />
        {settings.drift && (
          <ListButtonItem
            title={m.settings_notifications_drift_rule_title()}
            detail={driftSummary}
            suffix={chevron}
            onClick={() => push("NotificationDriftSettings", {})}
          />
        )}
      </SettingsSection>
      <SettingsSection title={m.settings_notifications_rebalancing_section()}>
        <ListSwitchItem
          suffix={<Switchmark />}
          title={m.settings_notifications_rebalancing_title()}
          detail={m.settings_notifications_rebalancing_detail({ days: REBALANCING_REMINDER_DAYS })}
          checked={settings.rebalancing}
          onCheckedChange={(rebalancing) => settings.update({ rebalancing })}
        />
      </SettingsSection>
      <p className="t3-regular text-fg-neutral-subtle px-x4 pt-x4">
        {m.settings_notifications_footer({
          quietStart: QUIET_START_HOUR - 12,
          quietEnd: QUIET_END_HOUR,
        })}
      </p>
      {/* 서버 알림과 달리 이 기기에서만 그리는 카드라 위 설명(모든 기기에 적용) 밖에 둔다. */}
      <LiveCardSettingsSection />
    </div>
  );
}
