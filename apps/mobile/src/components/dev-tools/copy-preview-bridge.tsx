"use client";

import { useEffect } from "react";
import { useSession } from "@mobile/lib/auth-client";
import { signInToDevScenario } from "@mobile/lib/dev-login";
import { clearCopyPreview, setCopyPreview, trackCopyRenders } from "@seedbook/domain/copy";
import {
  APP_SOURCE,
  isOnTopScreen,
  isStudioOrigin,
  parseStudioMessage,
  showsRendered,
  visibleKeys,
} from "./copy-preview";

/**
 * 문구 검수 앱의 미리보기 다리 (`copy-preview.ts`). 이 앱이 검수 앱 안 iframe 으로 떠 있을 때만 켠다 (dev 전용).
 *
 * - 로그인: 세션이 없으면 미리보기 계정(dev 시나리오 `copy-preview`)으로 들어간다. iframe 은 다른 사이트라 쿠키 대신
 *   토큰을 쓴다 (`lib/native/session-token.ts` `isCopyPreview`). 들어갈 때마다 처음 상태라 화면이 늘 같다.
 * - 문구: 고치는 중인 문구를 받아 바로 보이고(`setCopyPreview`) 그 키가 보이는 자리에 테두리를 그린다.
 * - 보이는 키: 앱이 채운 문구(`trackCopyRenders`)와 화면의 글자를 맞춰 지금 화면에 보이는 키를 검수 앱에 알린다
 *   (화면이 바뀔 때마다).
 */

const SCENARIO = "copy-preview";
const LOGIN_TRIED = "seedbook.copy-preview.login-tried";
const MARK = "data-copy-preview-mark";
/** 키마다 기억할 채운 문구 수 (매개변수에 따라 여러 개). */
const RENDERED_PER_KEY = 8;
const SETTLE_MS = 250;

const rendered = new Map<string, Set<string>>();
let selectedKey: string | null = null;

function remember(key: string, text: string) {
  const values = rendered.get(key) ?? new Set<string>();
  values.delete(text);
  values.add(text);
  while (values.size > RENDERED_PER_KEY) values.delete(values.values().next().value as string);
  rendered.set(key, values);
}

/** 화면 순서의 글자 칸 (글자 노드 + 접근성 이름). */
function screenTexts(): { text: string; element: HTMLElement }[] {
  const found: { text: string; element: HTMLElement }[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    const text = node.textContent ?? "";
    if (element && text.trim() && isOnTopScreen(element)) found.push({ text, element });
  }
  for (const element of document.querySelectorAll<HTMLElement>("[aria-label],[placeholder]")) {
    if (!isOnTopScreen(element)) continue;
    for (const name of ["aria-label", "placeholder"]) {
      const text = element.getAttribute(name);
      if (text?.trim()) found.push({ text, element });
    }
  }
  return found;
}

function clearMarks() {
  for (const element of document.querySelectorAll<HTMLElement>(`[${MARK}]`)) {
    element.style.outline = element.getAttribute(MARK) ?? "";
    element.style.outlineOffset = "";
    element.removeAttribute(MARK);
  }
}

/** 고른 키가 보이는 자리에 테두리. 처음 칠할 때만 그쪽으로 스크롤한다. */
function markKey(scroll: boolean) {
  clearMarks();
  const values = selectedKey ? rendered.get(selectedKey) : undefined;
  if (!values) return;
  const elements = new Set<HTMLElement>();
  for (const { text, element } of screenTexts()) {
    if ([...values].some((value) => showsRendered(text, value))) elements.add(element);
  }
  for (const element of elements) {
    element.setAttribute(MARK, element.style.outline);
    element.style.outline = "2px solid #ff3b30";
    element.style.outlineOffset = "2px";
  }
  if (scroll) [...elements][0]?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function CopyPreviewBridge() {
  const session = useSession() as { data?: { user?: unknown } | null; isPending?: boolean };

  // 미리보기 계정으로 들어간다 (한 번만 시도 — 실패하면 로그인 화면이 그대로 보인다).
  const signedOut = !session.isPending && !session.data?.user;
  useEffect(() => {
    if (!signedOut || window.sessionStorage.getItem(LOGIN_TRIED)) return;
    window.sessionStorage.setItem(LOGIN_TRIED, "1");
    void signInToDevScenario(SCENARIO, `${window.location.pathname}${window.location.search}`);
  }, [signedOut]);

  useEffect(() => {
    if (!signedOut) window.sessionStorage.removeItem(LOGIN_TRIED);
  }, [signedOut]);

  useEffect(() => {
    const reply = (message: Record<string, unknown>) =>
      window.parent.postMessage({ source: APP_SOURCE, ...message }, "*");

    trackCopyRenders(remember);

    let lastKeys = "";
    let timer: number | undefined;
    const report = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const keys = visibleKeys(
          rendered,
          screenTexts().map((t) => t.text)
        );
        const joined = keys.join(",");
        if (joined !== lastKeys) {
          lastKeys = joined;
          reply({ type: "keys", keys, path: window.location.pathname });
        }
        markKey(false);
      }, SETTLE_MS);
    };
    const observer = new MutationObserver(report);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || !isStudioOrigin(event.origin)) return;
      const message = parseStudioMessage(event.data);
      if (!message) return;
      clearCopyPreview();
      if (message.type === "clear") {
        selectedKey = null;
        clearMarks();
        return;
      }
      const changedKey = selectedKey !== message.key;
      selectedKey = message.key;
      reply({
        type: "shown",
        key: message.key,
        rejected: setCopyPreview(message.key, message.text),
      });
      // 다시 그린 뒤에 칠한다.
      window.setTimeout(() => markKey(changedKey), 150);
    };

    window.addEventListener("message", onMessage);
    reply({ type: "ready" });
    report();
    return () => {
      window.removeEventListener("message", onMessage);
      observer.disconnect();
      window.clearTimeout(timer);
      trackCopyRenders(null);
      clearCopyPreview();
      clearMarks();
    };
  }, []);
  return null;
}
