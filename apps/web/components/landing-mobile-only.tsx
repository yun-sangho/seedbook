"use client";

import { IconMobileLine } from "@karrotmarket/react-monochrome-icon";
import { APP_HOME } from "@mobile/lib/device";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { VStack } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { setViewOverride } from "@web/lib/view-override";

const HOST_MARK = "\u0000";

/**
 * 데스크탑 소개 페이지의 CTA. 앱 화면은 모바일 UI 뿐이라 로그인 대신 휴대폰 이용을 안내하고,
 * 원하면 이 브라우저에서 모바일 화면으로 열 수 있게 한다 (`seedbook.view=mobile` 쿠키).
 */
export function LandingMobileOnly({ host }: { host: string }) {
  // 주소만 굵게 — 문장은 한 키로 두고, 주소 자리에서 나눠 그린다.
  const visit = m.site_home_mobile_only_visit({ host: HOST_MARK });
  const [beforeHost, afterHost] = visit.split(HOST_MARK);
  return (
    <VStack align="flex-start" gap="x3">
      <Callout
        tone="neutral"
        prefixIcon={<IconMobileLine />}
        description={
          <>
            {beforeHost}
            <strong className="font-bold">{host}</strong>
            {afterHost}
          </>
        }
      />
      <ActionButton
        variant="neutralSolid"
        size="large"
        onClick={() => {
          setViewOverride("mobile");
          window.location.href = APP_HOME;
        }}
      >
        {m.site_home_mobile_only_open_here()}
      </ActionButton>
    </VStack>
  );
}
