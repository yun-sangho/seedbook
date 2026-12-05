import { id, type StackflowActions } from "@stackflow/core";
import { makeTemplate, type Route } from "@stackflow/plugin-history-sync";
import type { StackflowReactPlugin } from "@stackflow/react";
import { type TabKey, type TabsParams, tabOf, tabParams } from "./tabs";

/**
 * 화면 밖(탭바·시스템 뒤로가기·계정 전환)에서 스택을 다루는 함수들. 스택 설정(`stackflow.ts`)은
 * 화면들을 import 하므로, 화면에서도 쓸 수 있게 여기서는 스택을 import 하지 않는다.
 */
let actions: StackflowActions | null = null;
/** 스택이 뜨기 전에 온 일 (`whenStackReady`). */
let waiting: Array<() => void> = [];

export const stackControlPlugin: StackflowReactPlugin = () => ({
  key: "stack-control",
  onInit: (args) => {
    actions = args.actions;
    const run = waiting;
    waiting = [];
    // 첫 화면(history sync 의 처음 주소)이 자리 잡은 뒤에.
    if (run.length > 0) setTimeout(() => run.forEach((f) => f()), 0);
  },
});

/**
 * 스택이 뜬 뒤에 `run` 한다 — 앱이 파일로 켜졌을 때처럼 스택(화면 묶음은 늦게 불러온다)보다 먼저 온 일. 이미 떠
 * 있으면 바로.
 */
export function whenStackReady(run: () => void) {
  if (actions) run();
  else waiting.push(run);
}

/** 맨 위(나가는 중이 아닌) 화면의 이름. 스택이 뜨기 전이면 null. */
export function topScreenName(): string | null {
  const shown = actions?.getStack().activities.filter((activity) => !activity.exitedBy) ?? [];
  return shown.at(-1)?.name ?? null;
}

/** 루트 위에 쌓인 화면 수. 나가는 중인 화면은 세지 않는다. */
function depthAboveRoot(current: StackflowActions): number {
  return current.getStack().activities.filter((activity) => !activity.exitedBy).length - 1;
}

function popToRoot(current: StackflowActions, options: { animate: boolean }) {
  for (let left = depthAboveRoot(current); left > 0; left -= 1) {
    // 맨 위 화면만 움직이며 나가고, 그 아래 화면은 바로 사라진다.
    current.pop({ skipExitActiveState: !options.animate || left > 1 });
  }
}

function showTab(current: StackflowActions, tab: TabKey) {
  current.stepReplace({ stepId: id(), stepParams: tabParams(tab) });
}

/**
 * 하단 탭 전환. 탭 화면 4개는 루트 화면(`Tabs`) 하나 안에 살아 있고 여기서는 보일 탭만 바꾼다 —
 * 브라우저 히스토리에 쌓이지 않는다. 상세 화면에서 부르면 루트로 돌아가며 바꾼다.
 */
export function switchTab(tab: TabKey) {
  if (!actions) return;
  popToRoot(actions, { animate: true });
  showTab(actions, tab);
}

/**
 * 화면 밖에서(알림을 눌러) 상세 화면을 연다 — 그 탭으로 돌아간 뒤 그 위에 쌓아, 뒤로가기가 그 탭 목록으로 간다.
 * 화면 이름·params 는 `stackflow.ts` 의 activity 이름·주소 params 다.
 */
export function openScreen(
  tab: TabKey,
  activityName: string,
  activityParams: Record<string, string>
) {
  if (!actions) return;
  switchTab(tab);
  actions.push({ activityId: id(), activityName, activityParams });
}

/** 화면 하나의 주소 규칙 (`stackflow.ts` 의 activity 설정). */
export interface AppRoute {
  name: string;
  route: Route<unknown>;
}

/** 주소 규칙을 매칭 순서(history-sync `sortActivityRoutes` 와 같다 — 정적 경로가 `:param` 보다 먼저)로. */
let routes: AppRoute[] = [];

/** history-sync 의 경로 점수: 구간 수 + 정적 구간 10 · 파라미터 3 · 빈 구간 1. 높은 것부터 매칭한다. */
function routeScore(path: string): number {
  const segments = path.split("/");
  return segments.reduce(
    (score, segment) => score + (/^:[\w-]+$/.test(segment) ? 3 : segment === "" ? 1 : 10),
    segments.length
  );
}

/** 스택 설정이 화면 주소 규칙을 알려 준다 (`stackflow.ts` — 여기서는 스택을 import 하지 않는다). */
export function registerAppRoutes(activities: readonly AppRoute[]) {
  routes = [...activities].sort((a, b) => routeScore(b.route.path) - routeScore(a.route.path));
}

/**
 * 앱 경로(딥링크 `seedbook://<경로>`, `lib/app-link.ts`)의 화면을 연다 — 그 주소로 앱을 처음 열었을 때처럼 그 화면이
 * 깔고 앉는 화면(`defaultHistory`: 탭 목록, 상위 화면)을 아래에 두고 그 위에 쌓는다. 탭 경로면 탭만 바꾼다. 맞는
 * 화면이 없으면 false.
 */
export function openAppPath(path: string): boolean {
  if (!actions) return false;
  for (const { name, route } of routes) {
    const params = makeTemplate(route).parse<Record<string, string>>(path);
    if (!params) continue;
    if (name === "Tabs") {
      switchTab(tabOf(params as TabsParams));
      return true;
    }
    const history = route.defaultHistory?.(params, { initialContext: {} }) ?? [];
    const [root, ...between] = Array.isArray(history) ? history : history.entries;
    const tab = root?.activityName === "Tabs" ? tabOf(root.activityParams) : "home";
    popToRoot(actions, { animate: false });
    showTab(actions, tab);
    for (const entry of between) {
      actions.push({
        activityId: id(),
        activityName: entry.activityName,
        // 화면 params 는 모두 문자열 값이다 (`TabsParams` 는 interface 라 인덱스 시그니처가 없을 뿐).
        activityParams: entry.activityParams as Record<string, string | undefined>,
        skipEnterActiveState: true,
      });
    }
    actions.push({ activityId: id(), activityName: name, activityParams: params });
    return true;
  }
  return false;
}

// 루트 화면 안에서 먼저 되돌릴 것 (정원 홈의 식물 포커스 등). 되돌렸으면 true.
let rootBack: (() => boolean) | null = null;

/**
 * 루트에서 뒤로가기를 받을 함수를 건다 — 스택에 쌓인 화면이 없을 때만 불린다. 돌려준 함수를 부르면
 * 뗀다. 화면 안의 상태(포커스)는 브라우저 히스토리나 스택 화면으로 두지 않고 여기로 되돌린다.
 */
export function setRootBack(handler: () => boolean): () => void {
  rootBack = handler;
  return () => {
    if (rootBack === handler) rootBack = null;
  };
}

/**
 * 맨 위 화면에 쌓인 단계(step, 예: 목표 정하기의 식물 → 목표 금액 → 하고 싶은 일)가 있으면 하나 되돌린다.
 * 되돌렸으면 true. 앱 바 뒤로가기와 시스템 뒤로가기가 같이 쓴다 — 화면을 닫기 전에 이전 단계로.
 */
export function stepBack(): boolean {
  if (!actions) return false;
  const top = actions
    .getStack()
    .activities.filter((activity) => !activity.exitedBy)
    .at(-1);
  if (!top || top.steps.length <= 1) return false;
  actions.stepPop({});
  return true;
}

// 맨 위 화면이 닫히기 전에 물어볼 것 (포트폴리오 만들기의 "그만둘까요?"). 물었으면 true — 화면을 닫지 않는다.
let leaveGuard: (() => boolean) | null = null;

/**
 * 맨 위 화면을 닫기 전에 부를 함수를 건다 — 단계(step)를 다 되돌린 뒤, 화면을 닫으려 할 때만 불린다 (앱 바·시스템
 * 뒤로가기). 함수가 true 를 돌려주면 닫지 않는다. 돌려준 함수를 부르면 뗀다. 뒤로 스와이프는 거치지 않으니 건 화면은
 * 스와이프를 끈다 (`DetailScreen` 의 `preventSwipeBack`).
 */
export function setLeaveGuard(handler: () => boolean): () => void {
  leaveGuard = handler;
  return () => {
    if (leaveGuard === handler) leaveGuard = null;
  };
}

/** 화면을 닫기 전에 물어볼 것이 있으면 묻는다. 물었으면 true. */
export function guardLeave(): boolean {
  return leaveGuard?.() ?? false;
}

/** 한 화면(단계가 있으면 한 단계) 뒤로. 루트면 루트 화면이 되돌릴 것을 되돌리고, 그것도 없으면 false. */
export function goBack(): boolean {
  if (stepBack()) return true;
  if (guardLeave()) return true;
  if (actions && depthAboveRoot(actions) > 0) {
    actions.pop();
    return true;
  }
  return rootBack?.() ?? false;
}

let accountId: string | null = null;

/** 스택이 다른 계정이 보던 화면을 들고 있는지. 스택은 로그인 화면이 떠 있는 동안에도 남는다. */
export function isStackOfOtherAccount(userId: string | null): boolean {
  return accountId !== null && accountId !== userId;
}

/** 스택을 이 계정의 것으로 한다. 다른 계정이 보던 화면이 남아 있으면 홈 탭으로 되돌린다. */
export function bindStackToAccount(userId: string | null) {
  if (actions && isStackOfOtherAccount(userId)) {
    popToRoot(actions, { animate: false });
    showTab(actions, "home");
  }
  accountId = userId;
}
