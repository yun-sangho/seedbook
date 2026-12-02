import { isBackupFileUrl } from "@mobile/lib/native/backup-file-io";
import { APP_HOME, isAppPagePath } from "@seedbook/domain/app-routes";

/**
 * 앱을 연 주소 (딥링크) — 앱이 URL 이나 파일로 열리면 여기서 무엇을 할지 가른다 (`lib/native/app-url-open.ts` 가
 * 받고, `AppLinkRunner` 가 연다).
 *
 * - `seedbook://<앱 경로>` (개발용 앱 Seedbook Dev 는 `seedbook-dev://` — 두 앱이 한 기기에 같이 깔려도 스킴이
 *   겹치지 않게, iOS `SEEDBOOK_URL_SCHEME` 빌드 설정·Android `appUrlScheme` placeholder): 그 앱 화면을 연다.
 *   `seedbook://accounts/a1` 과 `seedbook:///accounts/a1` 둘 다 `/accounts/a1` 이다. 앱 화면 경로
 *   (`isAppPagePath`, `lib/device.ts`)만 열고, 계정 탈퇴처럼 링크로 열면 안 되는 화면은 열지 않는다. 쿼리·해시는
 *   버린다 (화면 상태를 링크로 넘기지 않는다).
 * - 백업 파일(`.seedbook`, `isBackupFileUrl`): 설정 → 백업 화면이 가져오기를 시작한다.
 * - 그 밖(카카오 로그인 주소, 웹 주소, 모르는 경로): 무시한다.
 */
export type AppLink = { type: "path"; path: string } | { type: "backup-file"; url: string };

/** 앱이 등록한 URL 스킴 — 출시 앱과 개발용 앱 (`ios/App/App.xcodeproj` · `android/app/build.gradle`). */
export const APP_URL_SCHEMES = ["seedbook", "seedbook-dev"] as const;

/** 링크로 열지 않는 화면 — 누가 보낸 링크 하나로 바로 열리면 안 되는 것. */
const NOT_LINKABLE = new Set(["/settings/delete-account"]);

/** 앱 id·문서 버전에 쓰는 글자만 (`%`·`<` 같은 것이 든 경로는 앱이 만든 경로가 아니다). */
const SEGMENT = /^[A-Za-z0-9_~-][A-Za-z0-9._~-]*$/;

export function parseAppLink(url: string): AppLink | null {
  if (isBackupFileUrl(url)) return { type: "backup-file", url };
  const path = appPathOf(url);
  if (path === null || NOT_LINKABLE.has(path) || !isAppPagePath(path)) return null;
  return { type: "path", path };
}

/** 앱 경로를 그 스킴의 링크로 (`/accounts/a1` → `seedbook://accounts/a1`). 시뮬레이터 QA 가 쓴다. */
export function appLinkUrl(path: string, scheme: (typeof APP_URL_SCHEMES)[number]): string {
  return `${scheme}://${path.replace(/^\/+/, "")}`;
}

/** 앱 스킴 주소의 앱 경로. 앱 스킴이 아니거나 앱이 만들 수 없는 경로면 null. */
function appPathOf(url: string): string | null {
  const scheme = APP_URL_SCHEMES.find((name) => url.startsWith(`${name}:`));
  if (!scheme) return null;
  const rest = url.slice(scheme.length + 1).split(/[?#]/)[0] ?? "";
  const segments = rest.split("/").filter((segment) => segment !== "");
  if (segments.length === 0) return APP_HOME;
  if (!segments.every((segment) => SEGMENT.test(segment))) return null;
  return `/${segments.join("/")}`;
}

/** 기다리는 링크를 다시 그린 페이지로 넘기는 자리 (sessionStorage). */
export const APP_LINK_STORAGE_KEY = "seedbook.app-link.pending";

type PageStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 저장해 둔 링크. 앱이 열 링크가 아니면(고쳐졌거나 깨졌으면) null. */
function readStoredLink(storage: PageStorage | null): AppLink | null {
  try {
    const raw = storage?.getItem(APP_LINK_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<{ type: string; path: string; url: string }>;
    if (value.type === "path" && typeof value.path === "string") {
      return parseAppLink(appLinkUrl(value.path, "seedbook"));
    }
    if (value.type === "backup-file" && typeof value.url === "string") {
      return parseAppLink(value.url);
    }
  } catch {
    // 깨진 값은 버린다.
  }
  return null;
}

function writeStoredLink(storage: PageStorage | null, link: AppLink | null) {
  try {
    if (link) storage?.setItem(APP_LINK_STORAGE_KEY, JSON.stringify(link));
    else storage?.removeItem(APP_LINK_STORAGE_KEY);
  } catch {
    // 남기지 못하면 이 페이지에서만 기다린다.
  }
}

/**
 * 받은 링크를 열 수 있을 때까지 들고 있는 문. 로그인·가입 단계를 마치고 앱 잠금이 풀려 있을 때만 열려 있다
 * (`AppLinkRunner` 가 `open`·`close`). 닫혀 있는 동안 온 링크는 마지막 하나만 들고 있다가 열릴 때 한 번 넘긴다.
 * 로그인·`reloadApp` 은 페이지를 다시 그리므로 기다리는 링크를 `storage`(앱을 끄면 사라지는 sessionStorage)에도
 * 두고, 다음 페이지의 문이 이어받는다.
 */
export function createAppLinkGate(storage: PageStorage | null = null) {
  let pending: AppLink | null = readStoredLink(storage);
  let deliver: ((link: AppLink) => void) | null = null;

  const flush = () => {
    if (!deliver || !pending) return;
    const link = pending;
    pending = null;
    writeStoredLink(storage, null);
    deliver(link);
  };

  return {
    receive(link: AppLink) {
      pending = link;
      writeStoredLink(storage, link);
      flush();
    },
    open(handler: (link: AppLink) => void) {
      deliver = handler;
      flush();
    },
    close() {
      deliver = null;
    },
  };
}

function pageStorage(): PageStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** 앱에 하나뿐인 문 — 앱 시작 때부터 링크를 받는다 (`startAppLinks`). */
export const appLinkGate = createAppLinkGate(pageStorage());
