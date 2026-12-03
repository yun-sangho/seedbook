import { useCopyVersion } from "@mobile/lib/live-copy";
import { useOtaChannel } from "@mobile/lib/native/ota-channel";
import { Badge } from "@mobile/seed-design/ui/badge";
import { m } from "@seedbook/domain/copy";

/**
 * OTA beta 채널인 동안 늘 보이는 '베타' 배지 (SEED Badge, informative — "베타 기능 안내"). 앱바 오른쪽
 * (`app/_stack/screens.tsx`)과 설정 > 앱 버전 줄에 단다. production·OTA 를 쓰지 않는 빌드·웹에서는 없다.
 */
export function OtaBetaBadge() {
  useCopyVersion();
  const channel = useOtaChannel();
  if (channel !== "beta") return null;
  return (
    <Badge tone="informative" variant="weak">
      {m.common_beta_badge()}
    </Badge>
  );
}
