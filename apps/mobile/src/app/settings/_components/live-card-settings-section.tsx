import { useEffect, useId, useState } from "react";
import { refreshRebalancingLiveCard } from "@mobile/features/rebalancing/components/rebalancing-live-card-runner";
import {
  type LiveCardSettings,
  readLiveCardSettings,
  writeLiveCardSettings,
} from "@mobile/features/rebalancing/utils/live-card-settings";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { type LiveActivityStatus, liveActivityStatus } from "@mobile/lib/native/live-activity";
import { openAppSettings } from "@mobile/lib/native/notifications";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListSwitchItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Switchmark } from "@mobile/seed-design/ui/switch";
import { isIosAppUserAgent } from "@seedbook/domain/app-routes";
import { m } from "@seedbook/domain/copy";

/**
 * 설정 → 알림 "잠금화면" — 리밸런싱 진행 카드(iOS 라이브 액티비티·Android 진행 알림)를 켜고 끄고, 종목·수량을
 * 숨긴다. 이 기기에만 적용된다 (`live-card-settings.ts`). 카드를 띄울 수 있는 앱(플러그인이 있는 바이너리, iOS 16.2+)
 * 에서만 보인다. 휴대폰 설정에서 막혀 있으면 그 사실을 알린다.
 */
export function LiveCardSettingsSection() {
  useCopyVersion();
  const titleId = useId();
  const [status, setStatus] = useState<LiveActivityStatus | null>(null);
  const [settings, setSettings] = useState<LiveCardSettings>(() =>
    readLiveCardSettings(getDeviceStorage())
  );

  useEffect(() => {
    let cancelled = false;
    const read = () =>
      void liveActivityStatus().then((value) => {
        if (!cancelled) setStatus(value);
      });
    read();
    // 휴대폰 설정에서 바꾸고 돌아올 수 있다.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") read();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  if (!status?.supported) return null;

  const update = (next: LiveCardSettings) => {
    writeLiveCardSettings(getDeviceStorage(), next);
    setSettings(next);
    refreshRebalancingLiveCard();
  };
  const canOpenPhoneSettings = isIosAppUserAgent(window.navigator.userAgent);

  return (
    <section aria-labelledby={titleId} className="pt-x4">
      <ListHeader id={titleId} variant="boldSolid">
        {m.settings_notifications_live_section()}
      </ListHeader>
      {!status.enabled && (
        <div className="px-x4 pb-x2">
          <Callout
            tone="warning"
            description={m.settings_notifications_live_blocked()}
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
      <List>
        <ListSwitchItem
          suffix={<Switchmark />}
          title={m.settings_notifications_live_title()}
          detail={m.settings_notifications_live_detail()}
          checked={settings.enabled}
          onCheckedChange={(enabled) => update({ ...settings, enabled })}
        />
        {settings.enabled && (
          <ListSwitchItem
            suffix={<Switchmark />}
            title={m.settings_notifications_live_hide_title()}
            detail={m.settings_notifications_live_hide_detail()}
            checked={settings.hideDetails}
            onCheckedChange={(hideDetails) => update({ ...settings, hideDetails })}
          />
        )}
      </List>
    </section>
  );
}
