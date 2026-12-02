import { appLinkGate, parseAppLink } from "@mobile/lib/app-link";

/**
 * 앱을 연 주소를 받는 곳 하나 — 딥링크(`seedbook://<앱 경로>`)와 다른 앱에서 연 백업 파일(`.seedbook`)이 모두 여기로
 * 온다 (`@capacitor/app` 의 `appUrlOpen`·`getLaunchUrl`). 무엇을 열지는 `parseAppLink` 가 가르고, 로그인·잠금이
 * 끝날 때까지 `appLinkGate` 가 들고 있다가 `AppLinkRunner` 가 연다.
 *
 * 앱 시작 때(`main.tsx`) 한 번 건다 — 로그인 화면·잠금 화면이 떠 있는 동안 온 주소도 놓치지 않게. 브라우저에서는
 * 아무것도 하지 않는다.
 */

/** 처음 켜질 때 같은 주소가 `getLaunchUrl`·`appUrlOpen` 둘로 올 수 있다 — 이 시간 안의 같은 주소는 한 번으로 친다. */
const DUPLICATE_OPEN_MS = 3_000;

/** 이 앱 실행에서 마지막으로 받은 주소 (sessionStorage — 페이지를 다시 그려도 남고, 앱을 다시 켜면 비워진다). */
const LAST_URL_KEY = "seedbook.app-url.last";

function isNativePlatform(): boolean {
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}

export async function startAppLinks(): Promise<void> {
  if (!isNativePlatform()) return;
  const { App } = await import("@capacitor/app");
  const lastUrl = readLastUrl();
  // iOS 는 같은 이름의 Inbox 사본을 다시 쓸 수 있어 계속 막지는 않는다.
  const recent = new Set<string>();
  const handle = (url: string | undefined) => {
    if (!url || recent.has(url)) return;
    const link = parseAppLink(url);
    if (!link) return;
    recent.add(url);
    setTimeout(() => recent.delete(url), DUPLICATE_OPEN_MS);
    writeLastUrl(url);
    appLinkGate.receive(link);
  };
  await App.addListener("appUrlOpen", ({ url }) => handle(url));
  // `getLaunchUrl` 은 앱을 켠 주소가 아니라 마지막으로 연 주소다 (iOS) — 페이지를 다시 그려도(로그인, `reloadApp`)
  // 그대로 남는다. 이 실행에서 이미 받은 주소면 다시 열지 않는다 (아직 못 연 링크는 `appLinkGate` 가 이어받는다).
  const launchUrl = (await App.getLaunchUrl())?.url;
  if (launchUrl && launchUrl !== lastUrl) handle(launchUrl);
}

function readLastUrl(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_URL_KEY);
  } catch {
    return null;
  }
}

function writeLastUrl(url: string) {
  try {
    window.sessionStorage.setItem(LAST_URL_KEY, url);
  } catch {
    // sessionStorage 를 못 쓰면 이 페이지에서만 한 번 (`recent`).
  }
}
