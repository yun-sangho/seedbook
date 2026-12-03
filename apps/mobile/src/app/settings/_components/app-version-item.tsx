import { useRef } from "react";
import { IconILowercaseSerifCircleLine } from "@karrotmarket/react-monochrome-icon";
import { OtaBetaBadge } from "@mobile/components/mobile/ota-beta-badge";
import { APP_VERSION } from "@mobile/lib/app-update";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { switchOtaChannel, useOtaChannel } from "@mobile/lib/native/ota-channel";
import { ListButtonItem } from "@mobile/seed-design/ui/list";
import { Snackbar, useSnackbarAdapter } from "@mobile/seed-design/ui/snackbar";
import { Icon } from "@seed-design/react";
import type { AppBundleChannel } from "@seedbook/domain/app-bundle";
import { m } from "@seedbook/domain/copy";

/** 숨은 beta 채널 토글: 버전 줄을 이만큼 연달아 누른다. */
const TAPS_TO_TOGGLE = 7;
/** 연달아 누른 것으로 보는 간격. */
const TAP_WINDOW_MS = 1500;

/**
 * 앱 버전 (설정 > 정보, OTA 를 쓰는 번들 앱만). 지금 쓰는 번들의 빌드도 같이 보인다 — 어느 화면 버전인지
 * 물을 때 쓴다. 숨은 기능: 7번 연달아 누르면 OTA 채널을 beta ↔ production 으로 바꾼다 (내부 테스터용,
 * 다음 확인부터 적용, `lib/native/ota-channel.ts`). 바뀌면 알림 막대로 알리고, beta 인 동안은 이 줄과
 * 앱바에 '베타' 배지가 붙는다.
 */
export function AppVersionItem() {
  const channel = useOtaChannel();
  if (!channel) return null;
  return <AppVersionRow channel={channel} />;
}

function AppVersionRow({ channel }: { channel: AppBundleChannel }) {
  useCopyVersion();
  const snackbar = useSnackbarAdapter();
  const taps = useRef<{ count: number; at: number }>({ count: 0, at: 0 });

  const build = (process.env.SEEDBOOK_APP_BUILD ?? "").slice(0, 7);

  const onTap = async () => {
    const now = Date.now();
    const next = now - taps.current.at < TAP_WINDOW_MS ? taps.current.count + 1 : 1;
    taps.current = { count: next, at: now };
    if (next < TAPS_TO_TOGGLE) return;
    taps.current = { count: 0, at: 0 };
    const toggled: AppBundleChannel = channel === "beta" ? "production" : "beta";
    if (!(await switchOtaChannel(toggled))) return;
    const message =
      toggled === "beta" ? m.settings_version_beta_on() : m.settings_version_beta_off();
    snackbar.create({ render: () => <Snackbar message={message} /> });
  };

  return (
    <ListButtonItem
      prefix={<Icon svg={<IconILowercaseSerifCircleLine />} />}
      title={m.settings_version_title({ version: APP_VERSION })}
      detail={build ? m.settings_version_build({ build }) : undefined}
      suffix={channel === "beta" ? <OtaBetaBadge /> : undefined}
      onClick={() => void onTap()}
    />
  );
}
