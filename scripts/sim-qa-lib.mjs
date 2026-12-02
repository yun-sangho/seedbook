/**
 * `scripts/sim-qa.mjs` 의 순수 로직 (테스트: `apps/server/test/dev-app/sim-qa-lib.test.ts`).
 *
 * 세션 시뮬레이터(`seedbook-<워크트리>`)를 computer-use 없이 조작한다:
 * - 앱 화면(WebView DOM): 그 시뮬레이터의 Web Inspector 소켓에 `ios_webkit_debug_proxy` 를 붙여 JS 를 돌린다.
 * - 시스템 동작: `xcrun simctl` (딥링크·푸시·권한·화면 모드·스크린샷).
 * - 네이티브 시트·시스템 팝업: 접근성 CLI AXe (`axe describe-ui`·`axe tap --label`).
 */

/** Seedbook Dev 번들 ID (출시 앱 `ing.boogie.seedbook` 은 건드리지 않는다). */
export const DEV_BUNDLE_ID = "ing.boogie.seedbook.dev";

/** 앱 WebView 페이지의 주소 머리 (Capacitor iOS 앱 origin). */
export const APP_ORIGIN = "capacitor://localhost";

/**
 * 그 시뮬레이터의 Web Inspector 소켓 경로. 켜진 시뮬레이터마다 `launchd_sim` 이 하나 돌고, 그 명령줄에 기기 폴더
 * (`…/CoreSimulator/Devices/<UDID>/…`)가 있다. 그 프로세스가 연 `com.apple.webinspectord_sim.socket` 이 그
 * 시뮬레이터 것이다 — 다른 세션 시뮬레이터의 소켓은 고르지 않는다. 없으면 null.
 *
 * @param {string} udid
 * @param {string} psOutput `ps -axo pid=,command=` 출력
 * @param {string} lsofOutput `lsof -aUc launchd_sim -Fpn` 출력 (`p<pid>` 줄 다음에 `n<경로>` 줄들)
 */
export function webInspectorSocketFor(udid, psOutput, lsofOutput) {
  const pids = new Set();
  for (const line of psOutput.split("\n")) {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (!match) continue;
    const [, pid, command] = match;
    if (/(^|\/)launchd_sim\b/.test(command) && command.includes(`/Devices/${udid}/`)) pids.add(pid);
  }
  let current = null;
  for (const line of lsofOutput.split("\n")) {
    if (line.startsWith("p")) current = line.slice(1).trim();
    else if (
      line.startsWith("n") &&
      current &&
      pids.has(current) &&
      line.endsWith("/com.apple.webinspectord_sim.socket")
    ) {
      return line.slice(1).trim();
    }
  }
  return null;
}

/**
 * `ios_webkit_debug_proxy` 의 기기 페이지 목록(`/json`)에서 앱 WebView 페이지. 앱 origin 의 페이지가 여럿이면
 * 마지막 것 (새로 뜬 WebView). 없으면 null.
 *
 * @param {Array<{ url?: string, title?: string, webSocketDebuggerUrl?: string }>} pages
 */
export function pickAppPage(pages) {
  const candidates = (pages ?? []).filter(
    (page) => page.webSocketDebuggerUrl && page.url?.startsWith(APP_ORIGIN)
  );
  return candidates.at(-1) ?? null;
}

/**
 * 화면에서 요소를 찾는 JS 조각 (`find(target)` 함수 정의). 대상은 CSS 선택자(`css=` 로 강제) 또는 보이는 글자
 * (`text=` 로 강제). 글자는 공백을 정리해 완전히 같은 것을 먼저, 없으면 포함하는 것을 찾고, 누를 수 있는
 * 요소(button·a·[role=button|tab|…]·label·input) 를 먼저, 그중 가장 안쪽 요소를 고른다 (포함으로 찾을 때는 누를 수
 * 있는 요소만). 스택 아래 화면처럼 다른
 * 요소에 덮인 것(가운데 점을 눌렀을 때 다른 요소가 받는 것)은 뺀다. 포함으로 찾은 것이 여럿이면 고르지 않고
 * 후보를 담아 예외 — 엉뚱한 것을 누르지 않게.
 */
const FIND_SOURCE = `
const norm = (s) => String(s ?? "").replace(/\\s+/g, " ").trim();
const visible = (el) => {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
};
const covered = (el) => {
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
  const hit = document.elementFromPoint(x, y);
  return !hit || !(el === hit || el.contains(hit) || hit.contains(el));
};
const INTERACTIVE = "button,a,[role=button],[role=tab],[role=link],[role=checkbox],[role=radio],[role=switch],[role=menuitem],[role=option],label,input,textarea,select,summary";
const describe = (el) => {
  const text = norm(el.innerText || el.getAttribute("aria-label") || el.value || "").slice(0, 60);
  return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (text ? ' "' + text + '"' : "");
};
const find = (target) => {
  const css = target.startsWith("css=") ? target.slice(4) : null;
  const text = target.startsWith("text=") ? norm(target.slice(5)) : null;
  if (css !== null || (text === null && /^[#.\\[]|^[a-z]+[#.\\[:]/i.test(target))) {
    try {
      const found = [...document.querySelectorAll(css ?? target)].filter((el) => visible(el) && !covered(el));
      if (found.length) return found.at(-1);
    } catch {}
    if (css !== null) return null;
  }
  const want = text ?? norm(target);
  const all = [...document.querySelectorAll("body *")].filter(visible);
  const label = (el) => norm(el.innerText || el.getAttribute("aria-label") || el.value || el.placeholder || "");
  const pick = (match, { interactiveOnly }) => {
    const hits = all.filter((el) => match(label(el)) && !covered(el));
    const interactive = hits.filter((el) => el.matches(INTERACTIVE));
    const pool = interactive.length || interactiveOnly ? interactive : hits;
    return pool.filter((el) => !pool.some((other) => other !== el && el.contains(other)));
  };
  const exact = pick((s) => s === want, { interactiveOnly: false });
  if (exact.length) return exact.at(-1);
  const partial = pick((s) => s.includes(want), { interactiveOnly: true });
  if (partial.length > 1) {
    throw new Error("글자가 들어간 것이 여럿이다 — 전체 글자나 css= 로 고른다: " + partial.slice(0, 5).map(describe).join(" | "));
  }
  return partial[0] ?? null;
};
`;

/**
 * 대상을 찾아 누르는 JS (식). 찾으면 화면 안으로 스크롤하고 `click()` — React 의 onClick 이 받는다. 결과는 누른
 * 요소 설명 문자열, 못 찾으면 예외.
 */
export function tapExpression(target) {
  return `(() => {${FIND_SOURCE}
const el = find(${JSON.stringify(target)});
if (!el) throw new Error("찾지 못했다: " + ${JSON.stringify(target)});
el.scrollIntoView({ block: "center" });
el.focus?.();
el.click();
return "눌렀다: " + describe(el);
})()`;
}

/**
 * 입력칸에 글자를 넣는 JS (식). React 가 받도록 기본 value setter 로 넣고 input·change 이벤트를 보낸다.
 */
export function typeExpression(target, text) {
  return `(() => {${FIND_SOURCE}
let el = find(${JSON.stringify(target)});
if (el && !el.matches("input,textarea")) el = el.querySelector("input,textarea") ?? (el.htmlFor ? document.getElementById(el.htmlFor) : null);
if (!el) throw new Error("입력칸을 찾지 못했다: " + ${JSON.stringify(target)});
el.focus();
const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(text)});
el.dispatchEvent(new Event("input", { bubbles: true }));
el.dispatchEvent(new Event("change", { bubbles: true }));
return "입력했다: " + describe(el);
})()`;
}

/** 대상이 보이는지 (찾으면 설명 문자열, 없으면 null) — `wait` 가 되풀이해 부른다. */
export function findExpression(target) {
  return `(() => {${FIND_SOURCE}
const el = find(${JSON.stringify(target)});
return el ? describe(el) : null;
})()`;
}

/**
 * 지금 경로와 화면에 보이는 글자 (줄 단위). 화면 밖·다른 요소에 덮인 글자(스택 아래 화면 등)는 뺀다 — 글자 조각의
 * 가운데 점을 눌렀을 때 그 글자의 요소가 받는 것만. `all` 이면 문서 전체 글자 (`innerText`).
 */
export function screenTextExpression({ all = false } = {}) {
  if (all) {
    return `(() => location.pathname + location.search + "\\n---\\n" + document.body.innerText.split("\\n").map((s) => s.trim()).filter(Boolean).join("\\n"))()`;
  }
  return `(() => {
const lines = [];
let last = null;
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode;
  const text = node.textContent.replace(/\\s+/g, " ").trim();
  if (!text || !node.parentElement) continue;
  const range = document.createRange();
  range.selectNodeContents(node);
  const r = range.getClientRects()[0];
  if (!r || r.width === 0) continue;
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
  const hit = document.elementFromPoint(x, y);
  const owner = node.parentElement;
  if (!hit || !(hit === owner || owner.contains(hit) || hit.contains(owner))) continue;
  const row = Math.round(r.top);
  if (last && Math.abs(last.row - row) <= 4) last.parts.push(text);
  else lines.push((last = { row, parts: [text] }));
}
return location.pathname + location.search + "\\n---\\n" + lines.map((l) => l.parts.join("  ")).join("\\n");
})()`;
}

/**
 * AXe 에이전트 스냅샷(`axe describe-ui --agent --view full`) 의 줄 `ref|동작|종류|이름|값|식별자` 을 객체로. 일반
 * 트리(`describe-ui`)는 알림 배너 같은 시스템 위의 요소 이름을 비워 두지만 에이전트 스냅샷은 담는다.
 *
 * @param {string[]} rows `data.capture.targets` · `data.capture.text`
 */
export function parseAgentRows(rows) {
  return (rows ?? []).map((row) => {
    const [ref = "", actions = "", role = "", label = "", value = "", id = ""] = row.split("|");
    return { ref, actions: actions.split(",").filter(Boolean), role, label, value, id };
  });
}

/** 에이전트 스냅샷 줄을 사람이 읽는 줄로: `<종류> "<이름>" [값] (id=식별자)`. */
export function formatAgentRow({ role, label, value, id }) {
  const shownValue = value && value !== label ? ` [${value}]` : "";
  const shownId = id && id !== label ? ` (id=${id})` : "";
  return `${role} "${label}"${shownValue}${shownId}`;
}

/**
 * 이름으로 누를 요소를 에이전트 스냅샷에서 고른다: 누를 수 있는(`tap`) 요소 가운데 이름이 같은 것, 없으면 이름에
 * 그 글자가 들어간 것. 누를 때는 식별자(`axe tap --id`)를 쓰므로 식별자가 없는 것은 고르지 못한다. 여럿이면
 * 고르지 않고 후보를 담아 예외, 없으면 null.
 *
 * @param {ReturnType<typeof parseAgentRows>} rows
 * @param {string} name
 */
export function pickAgentTarget(rows, name) {
  const tappable = rows.filter((row) => row.actions.includes("tap"));
  const exact = tappable.filter((row) => row.label === name);
  const matches = exact.length ? exact : tappable.filter((row) => row.label.includes(name));
  if (matches.length > 1) {
    throw new Error(
      `"${name}" 이 들어간 요소가 여럿이다 — 전체 이름을 쓴다: ${matches
        .slice(0, 5)
        .map(formatAgentRow)
        .join(" | ")}`
    );
  }
  const [match] = matches;
  if (!match) return null;
  if (!match.id) throw new Error(`식별자가 없어 누르지 못한다: ${formatAgentRow(match)}`);
  return match;
}

/**
 * `xcrun simctl push` 에 넘길 APNs payload. 앱의 알림 탭 처리(`lib/native/notifications.ts` `readTap`)가 읽는
 * `kind`·`portfolioId`·`rebalancingId` 를 최상위에 둔다.
 *
 * @param {{ title?: string, body?: string, kind?: string, portfolioId?: string, rebalancingId?: string }} options
 */
export function pushPayload({ title = "씨드북", body = "QA 알림", kind = "notice", ...data } = {}) {
  const extra = Object.fromEntries(
    Object.entries(data).filter(([, value]) => typeof value === "string" && value)
  );
  return {
    "Simulator Target Bundle": DEV_BUNDLE_ID,
    aps: { alert: { title, body }, sound: "default" },
    kind,
    ...extra,
  };
}

/** `simctl privacy` 가 받는 서비스 (알림 권한은 없다 — 알림 팝업은 `ui-tap` 으로 누른다). */
export const PRIVACY_SERVICES = [
  "all",
  "calendar",
  "contacts-limited",
  "contacts",
  "location",
  "location-always",
  "photos-add",
  "photos",
  "media-library",
  "microphone",
  "motion",
  "reminders",
  "siri",
];

/** Seedbook Dev 의 앱 딥링크 스킴 (출시 앱은 `seedbook`, `apps/mobile/src/lib/app-link.ts`). */
const DEV_APP_URL_SCHEME = "seedbook-dev";

/**
 * `open` 인자를 simctl openurl 주소로. `/accounts/a1` 처럼 `/` 로 시작하면 앱 안 경로라 Seedbook Dev 의 딥링크
 * (`seedbook-dev://accounts/a1`)로 연다 — 앱이 그 화면을 탭 목록 위에 쌓는다. 앱 화면 경로가 아니면 앱이 무시한다.
 * 주소를 바꿔 새로고침하는 길은 두지 않는다 (새로고침은 `reloadApp()` 으로만 — 기기 저장 대기열이 비기 전에
 * 새로고침하면 local 모드 데이터가 사라질 수 있다).
 */
export function openUrlArgument(value) {
  if (!value) throw new Error("주소가 필요하다 (예: /accounts, https://…, kakao<키>://…)");
  if (value.startsWith("/")) return `${DEV_APP_URL_SCHEME}://${value.replace(/^\/+/, "")}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value))
    throw new Error(`스킴이 없는 주소다: ${value} (예: https://…)`);
  return value;
}
