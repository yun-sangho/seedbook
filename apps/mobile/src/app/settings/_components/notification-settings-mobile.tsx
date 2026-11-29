"use client";

import { type ReactNode, useEffect, useId, useState } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { NOTIFICATIONS_CHANGED_EVENT } from "@mobile/features/notifications/components/notification-runner";
import {
  syncNotificationSettings,
  useNotificationSettingsStore,
} from "@mobile/features/notifications/stores/notification-settings-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { describeDriftRuleShort } from "@mobile/features/portfolio/utils/drift-percent";
import { isIosAppUserAgent } from "@mobile/lib/device";
import {
  type NotificationPermission,
  notificationPermission,
  openAppSettings,
  requestNotificationPermission,
} from "@mobile/lib/native/notifications";
import { getStorageMode, type StorageMode } from "@mobile/lib/storage-mode";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { Icon } from "@seed-design/react";
import {
  DRIFT_REPEATS,
  type DriftRepeat,
  driftRepeatLabel,
  plantNotificationLabel,
  QUIET_END_HOUR,
  QUIET_START_HOUR,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";
import { useFlow } from "@stackflow/react";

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
 * 설정 → 알림. 알림은 클라우드 저장에서만 받는다 — 이 기기에만 저장하면 안내와 저장 위치로 가는 길만 보인다.
 * 목표·포트폴리오·리밸런싱 묶음(List Header)마다 켜고 끄는 스위치를 두고, 포트폴리오(비중 이탈) 묶음에는 "알림 기준"
 * 한 줄(요약)을 함께 둔다 — 비중 이탈은 벗어난 날 바로 알리고, 그 줄이 여는 "알림 기준" 화면
 * (`drift-notification-settings-mobile.tsx`)에서 계속 벗어나 있으면 다시 받을지와 포트폴리오별 받기를 고른다. 비중 알림을 켜면 모든 포트폴리오를 받는다. 휴대폰에서 알림을 막았거나
 * 앱이 아니면 스위치를 흐리게 하고,
 * iOS 앱에서는 휴대폰 설정으로 가는 링크를 단다. 알림은 서버가 평일 장 마감 뒤 판단해 보내고, 설정은 계정에 하나라 모든 기기에 같이 적용된다.
 */
export function NotificationSettingsMobile() {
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

  if (storageMode === "local") {
    return (
      <div className="pb-x6">
        <div className="px-x4 pt-x4">
          <Callout
            tone="informative"
            description="알림은 클라우드에 저장할 때 받을 수 있어요. 서버가 장 마감 뒤 종가로 계산해서 알려 드려요."
          />
        </div>
        <List>
          <ListButtonItem
            title="저장 위치 바꾸기"
            detail="이 기기에만 저장"
            onClick={() => push("StorageMode", {})}
          />
        </List>
      </div>
    );
  }

  const enable = async () => {
    const granted = await requestNotificationPermission();
    setPermission(granted ? "granted" : "denied");
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
  };

  // 휴대폰에서 알림을 막았거나 앱이 아니면 받을 수 없다 — 스위치는 흐리게 (설정 값은 그대로 둔다).
  const blocked = permission === "denied" || permission === "unavailable";
  const canOpenPhoneSettings = isIosAppUserAgent(window.navigator.userAgent);

  const muted = new Set(settings.mutedPortfolioIds);
  const notifiedCount = portfolios.filter((p) => !muted.has(p.id)).length;
  const setPortfolioNotify = (portfolioId: string, notify: boolean) => {
    const others = settings.mutedPortfolioIds.filter((id) => id !== portfolioId);
    settings.update({ mutedPortfolioIds: notify ? others : [...others, portfolioId] });
  };
  const driftSummary = [
    driftRepeatLabel(settings.driftRepeat),
    portfolios.length > 0 ? `포트폴리오 ${portfolios.length}개 중 ${notifiedCount}개` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="pb-x6">
      {permission === "unavailable" && (
        <div className="px-x4 pt-x4">
          <Callout tone="informative" description="알림은 Seedbook 앱에서 받을 수 있어요." />
        </div>
      )}
      {permission === "denied" && (
        <div className="px-x4 pt-x4">
          <Callout
            tone="warning"
            description={
              canOpenPhoneSettings
                ? "휴대폰에서 Seedbook 알림이 꺼져 있어요. 켜야 아래 알림을 받을 수 있어요."
                : "알림이 꺼져 있어요. 휴대폰 설정 → Seedbook → 알림에서 허용해 주세요."
            }
            linkProps={
              canOpenPhoneSettings
                ? { children: "휴대폰 설정 열기", onClick: () => openAppSettings() }
                : undefined
            }
          />
        </div>
      )}
      {permission === "prompt" && (
        <List>
          <ListButtonItem
            title="알림 켜기"
            detail="허용하면 아래에서 고른 알림을 받아요"
            onClick={() => void enable()}
          />
        </List>
      )}
      <SettingsSection title="목표">
        <ListSwitchItem
          suffix={<Switchmark />}
          title="목표에 닿았을 때"
          detail="평가금액이 다음 목표에 닿으면 알려요"
          checked={settings.goal}
          disabled={blocked}
          onCheckedChange={(goal) => settings.update({ goal })}
        />
      </SettingsSection>
      <SettingsSection title="포트폴리오">
        <ListSwitchItem
          suffix={<Switchmark />}
          title="기준을 벗어났을 때"
          detail="비중이 포트폴리오 기준을 벗어난 날 알려요"
          checked={settings.drift}
          disabled={blocked}
          // 켜면 모든 포트폴리오를 다시 받는다 (포트폴리오별로 끈 것은 켠 뒤에 다시 고른다).
          onCheckedChange={(drift) =>
            settings.update(drift ? { drift, mutedPortfolioIds: [] } : { drift })
          }
        />
        {settings.drift && (
          <ListButtonItem
            title="알림 기준"
            detail={driftSummary}
            suffix={chevron}
            disabled={blocked}
            onClick={() => push("NotificationDriftSettings", {})}
          />
        )}
      </SettingsSection>
      <SettingsSection title="리밸런싱">
        <ListSwitchItem
          suffix={<Switchmark />}
          title="할 일이 남았을 때"
          detail={`시작하고 ${REBALANCING_REMINDER_DAYS}일이 지나도 남아 있으면 알려요`}
          checked={settings.rebalancing}
          disabled={blocked}
          onCheckedChange={(rebalancing) => settings.update({ rebalancing })}
        />
      </SettingsSection>
      <p className="t3-regular text-fg-neutral-subtle px-x4 pt-x4">
        평일 장 마감 뒤 종가로 계산해서 알려요. 하루에 한 번만, 여러 개면 묶어서 보내요. 밤{" "}
        {QUIET_START_HOUR - 12}시부터 아침 {QUIET_END_HOUR}시까지는 보내지 않아요. 알림 설정은 이
        계정의 모든 기기에 적용돼요.
      </p>
    </div>
  );
}
