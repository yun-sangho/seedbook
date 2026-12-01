import { BACKUP_FILE_EXTENSION, BACKUP_FILE_MIME } from "@seedbook/domain/backup-file";

/**
 * 백업 파일(`.seedbook`)을 기기에 내보내고, 다른 앱에서 연 파일을 읽는다.
 *
 * - 내보내기: 네이티브 앱은 앱 임시 폴더(Cache)에 쓰고 공유 시트(파일 앱에 저장·AirDrop·메일)로 넘긴다
 *   (`@capacitor/filesystem` · `@capacitor/share`). WKWebView 는 `<a download>` Blob 을 저장하지 않는다. 브라우저
 *   (dev)는 내려받는다. 두 플러그인이 없는 옛 바이너리(OTA 번들)도 내려받기로 — 앱에서는 아무 일도 일어나지 않으니
 *   이 화면을 담은 번들은 두 플러그인이 든 바이너리(`apps/mobile/package.json` `version`) 이상에만 낸다.
 * - 파일로 열기: iOS 는 파일 앱·메시지·메일에서 `.seedbook` 을 누르면 앱이 `file://` 주소(앱 Inbox 사본)로,
 *   Android 는 `content://` 주소로 열린다 (`Info.plist` `CFBundleDocumentTypes`, `AndroidManifest.xml` intent-filter).
 *   `@capacitor/app` 의 `appUrlOpen`·`getLaunchUrl` 로 받는다.
 */

const DUPLICATE_OPEN_MS = 3_000;

type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
};

function capacitor(): CapacitorGlobal | undefined {
  return (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** 공유 시트로 내보낼 수 있는 앱인지 (두 플러그인이 든 바이너리). */
function canShareFile(): boolean {
  const cap = capacitor();
  return (
    cap?.isNativePlatform?.() === true &&
    cap.isPluginAvailable?.("Filesystem") === true &&
    cap.isPluginAvailable?.("Share") === true
  );
}

export type SaveResult = "shared" | "cancelled" | "downloaded";

/** 백업 파일을 내보낸다. 공유 시트를 닫으면 `cancelled`. */
export async function saveBackupFile(bytes: Uint8Array, fileName: string): Promise<SaveResult> {
  if (!canShareFile()) {
    download(bytes, fileName);
    return "downloaded";
  }
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: toBase64(bytes),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ files: [uri] });
    return "shared";
  } catch (error) {
    if (isShareCancel(error)) return "cancelled";
    throw error;
  } finally {
    // 공유가 끝나면 (파일 앱이 사본을 만들었다) 임시 파일을 지운다.
    void Filesystem.deleteFile({ path: fileName, directory: Directory.Cache }).catch(() => {});
  }
}

/** 공유 시트를 사용자가 닫았을 때 플러그인이 던지는 오류 (iOS·Android 모두 "Share canceled"). */
function isShareCancel(error: unknown): boolean {
  return error instanceof Error && /cancel/i.test(error.message);
}

function download(bytes: Uint8Array, fileName: string) {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: BACKUP_FILE_MIME }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 다른 앱에서 연 백업 파일 주소인지. iOS 는 앱 Inbox 사본(`file://…/tmp/<번들 ID>-Inbox/….seedbook` — 공유 시트로
 * 연 사본과, 파일 앱에서 제자리로 연 원본을 `SceneDelegate.swift` 가 복사한 사본)만 받는다. 원본 주소는 받지 않는다
 * (읽은 뒤 지우므로). Android 는 `content://` (이름이 주소에 없을 수 있다 — intent-filter 가 이미 걸렀다). 카카오
 * 로그인 주소(`kakao…://`)는 아니다.
 */
export function isBackupFileUrl(url: string): boolean {
  if (url.startsWith("content://")) return true;
  if (!url.startsWith("file://")) return false;
  const path = decodeURIComponent(url.split(/[?#]/)[0] ?? "");
  return /-Inbox\//.test(path) && path.toLowerCase().endsWith(BACKUP_FILE_EXTENSION);
}

/** 연 파일의 바이트. iOS Inbox 사본은 읽은 뒤 지운다 (원본이 아니라 앱이 받은 사본이다). */
export async function readOpenedFile(url: string): Promise<Uint8Array> {
  const { Filesystem } = await import("@capacitor/filesystem");
  const { data } = await Filesystem.readFile({ path: url });
  const bytes =
    typeof data === "string" ? fromBase64(data) : new Uint8Array(await data.arrayBuffer());
  if (url.startsWith("file://")) {
    void Filesystem.deleteFile({ path: url }).catch(() => {});
  }
  return bytes;
}

/**
 * 앱이 백업 파일로 열리면 `handler(url)`. 앱이 그 파일로 처음 켜졌을 때(`getLaunchUrl`)와 켜져 있을 때
 * (`appUrlOpen`) 모두. 돌려준 함수로 뗀다. 플러그인이 없으면(브라우저) 아무것도 하지 않는다.
 */
export async function onBackupFileOpen(handler: (url: string) => void): Promise<() => void> {
  if (capacitor()?.isNativePlatform?.() !== true) return () => {};
  const { App } = await import("@capacitor/app");
  // 처음 켜질 때는 같은 주소가 `getLaunchUrl` 과 `appUrlOpen` 둘로 올 수 있다 — 잠깐 동안만 한 번으로 친다
  // (iOS 는 같은 이름의 Inbox 사본을 다시 쓸 수 있어 계속 막지 않는다).
  const recent = new Set<string>();
  const handle = (url: string | undefined) => {
    if (!url || !isBackupFileUrl(url) || recent.has(url)) return;
    recent.add(url);
    setTimeout(() => recent.delete(url), DUPLICATE_OPEN_MS);
    handler(url);
  };
  const listener = await App.addListener("appUrlOpen", ({ url }) => handle(url));
  // 앱을 켠 파일 주소는 앱을 다시 그려도(가져온 뒤 `reloadApp`, 계정 바꿈) 그대로 남는다 — 한 번만 쓴다.
  const launchUrl = (await App.getLaunchUrl())?.url;
  if (launchUrl && !wasLaunchUrlHandled(launchUrl)) handle(launchUrl);
  return () => void listener.remove();
}

const LAUNCH_URL_KEY = "seedbook.backup-file.launch-url";

/** 앱을 켠 파일 주소를 이 앱 실행에서 이미 썼는지 (sessionStorage — 새로고침에 남고 앱을 다시 켜면 비워진다). */
function wasLaunchUrlHandled(url: string): boolean {
  try {
    if (window.sessionStorage.getItem(LAUNCH_URL_KEY) === url) return true;
    window.sessionStorage.setItem(LAUNCH_URL_KEY, url);
  } catch {
    // sessionStorage 를 못 쓰면 이 페이지에서만 한 번 (`recent`).
  }
  return false;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}
