/**
 * 문구 검수 앱(apps/copy-studio)이 이 앱을 iframe 으로 띄우고 고치는 중인 문구를 보내는 약속 (dev 전용 — 개발용 FAB 과
 * 같이 운영 빌드에서 빠진다). 검수 앱 → 앱: `show`(이 키를 이 문구로 보이고 그 자리를 표시) · `clear`. 앱 → 검수 앱:
 * `ready`(받을 준비) · `shown`(미리보기 결과).
 */

export const STUDIO_SOURCE = "seedbook-copy-studio";
export const APP_SOURCE = "seedbook-app";

export type StudioMessage = { type: "show"; key: string; text: string } | { type: "clear" };

export function parseStudioMessage(data: unknown): StudioMessage | null {
  if (!data || typeof data !== "object") return null;
  const message = data as Record<string, unknown>;
  if (message.source !== STUDIO_SOURCE) return null;
  if (message.type === "clear") return { type: "clear" };
  if (
    message.type === "show" &&
    typeof message.key === "string" &&
    typeof message.text === "string"
  ) {
    return { type: "show", key: message.key, text: message.text };
  }
  return null;
}

/** 이 컴퓨터의 dev 서버만 (검수 앱은 슬롯 포트에서 뜬다). */
export function isStudioOrigin(origin: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
}

/** 짧은 문구("앱")는 글자 칸 전체가 그 문구일 때만, 긴 문구는 칸 안에 들어 있어도 그 문구로 본다. */
const CONTAINS_MIN_LENGTH = 6;

export function showsRendered(nodeText: string, rendered: string): boolean {
  const text = nodeText.trim();
  if (!rendered.trim()) return false;
  if (text === rendered.trim()) return true;
  return rendered.length >= CONTAINS_MIN_LENGTH && text.includes(rendered);
}

/**
 * 화면의 글자 칸들(`texts`, 화면 순서)과 키마다 채운 문구(`rendered`)로 지금 보이는 키 — 화면 순서로.
 */
export function visibleKeys(
  rendered: ReadonlyMap<string, ReadonlySet<string>>,
  texts: readonly string[]
): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const text of texts) {
    for (const [key, values] of rendered) {
      if (seen.has(key)) continue;
      if ([...values].some((value) => showsRendered(text, value))) {
        seen.add(key);
        found.push(key);
      }
    }
  }
  return found;
}

/**
 * 지금 맨 위 화면의 것인가 — 스택은 아래 화면도 DOM 에 둔다. 화면 뿌리(SEED AppScreen, `data-transition-state`) 중
 * 맨 위(`data-activity-is-top`)이거나 어느 화면에도 없으면(페이지에 뜬 대화상자) 본다. 숨긴 탭(`<Activity>`)은 뺀다.
 */
export function isOnTopScreen(element: Element): boolean {
  const visible = (element as HTMLElement).checkVisibility?.() ?? true;
  if (!visible) return false;
  const root = element.closest("[data-transition-state]");
  return root === null || root.hasAttribute("data-activity-is-top");
}
