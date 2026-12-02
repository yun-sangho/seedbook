import "./styles";
import { StrictMode } from "react";
import { isIosAppUserAgent } from "@seedbook/domain/app-routes";
import { hydrateRoot } from "react-dom/client";
import { sitePageFor } from "./pages";
import { Site } from "./site";

/**
 * 옛 iOS 앱(원격 WebView 셸)은 WebView 가 상태바·홈 인디케이터 뒤까지 차고, `viewport-fit=cover` 가 있어야
 * `env(safe-area-inset-*)` 가 0 이 아니다. 브라우저와 Android 앱은 화면을 알아서 안쪽에 두므로 켜지 않는다
 * (켜면 iOS Safari 가로 모드에서 내용이 노치 뒤로 들어간다). 정적 HTML 이라 브라우저에서 고른다.
 */
function coverSafeAreaInIosApp() {
  if (!isIosAppUserAgent(navigator.userAgent)) return;
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute("content", "width=device-width, initial-scale=1, viewport-fit=cover");
}

coverSafeAreaInIosApp();

const root = document.getElementById("root");
if (!root) throw new Error("#root is missing");
hydrateRoot(
  root,
  <StrictMode>
    <Site page={sitePageFor(window.location.pathname)} />
  </StrictMode>
);
