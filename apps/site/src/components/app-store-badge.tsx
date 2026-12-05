import { m } from "@seedbook/domain/copy";
import { SITE_BASE } from "../pages";

/** 씨드북 iOS 앱의 App Store 주소 (앱 id 6840283633, 한국 스토어). */
export const APP_STORE_URL = "https://apps.apple.com/kr/app/id6840283633";

/** 배지 높이(px). Apple 배지 가이드의 화면 최소 높이 40px 보다 크게 둔다. */
const BADGE_HEIGHT = 48;
/** 공식 배지 파일의 viewBox 비율 (129.70071 × 40). */
const BADGE_WIDTH = Math.round((BADGE_HEIGHT * 129.70071) / 40);

/**
 * Apple 공식 "App Store에서 다운로드하기" 배지 (한국어, 검정). 파일은 Apple 마케팅 도구에서 받은 그대로이고
 * (`public/app-store-badge-ko.svg`) 색·모양을 바꾸지 않는다. 둘레에는 배지 높이의 1/4 (12px) 이상 다른 것을
 * 두지 않는다 (Apple 배지 가이드) — 놓는 쪽이 지킨다.
 */
export function AppStoreBadge() {
  return (
    <a href={APP_STORE_URL} className="block w-fit">
      <img
        src={`${SITE_BASE}app-store-badge-ko.svg`}
        alt={m.site_home_app_store_badge_alt()}
        width={BADGE_WIDTH}
        height={BADGE_HEIGHT}
        className="block"
      />
    </a>
  );
}
