/**
 * 하단 탭. 주소는 `/<탭>` 이다 (`/home`·`/accounts`·`/rebalancing`·`/settings`).
 * 설정의 하위 화면(`/settings/...`)은 설정 탭 위에 쌓인다 (`stackflow.ts`).
 *
 * 포트폴리오는 탭이 아니라 홈 정원의 목록이다 (식물 하나 = 포트폴리오 하나, 사용자 결정 2026-11-30). 옛 주소
 * `/portfolios` 는 모르는 탭이라 홈으로 열리고, 상세(`/portfolios/:id`)는 홈 위에 쌓인다.
 */
export const TAB_KEYS = ["home", "accounts", "rebalancing", "settings"] as const;
export type TabKey = (typeof TAB_KEYS)[number];

/** `Tabs` 화면의 params. 홈은 `tab` 이 없다 (주소는 `/home`, `tabPath`). */
export interface TabsParams {
  tab?: string;
}

export function tabParams(tab: TabKey): { tab?: string } {
  return tab === "home" ? {} : { tab };
}

/** 모르는 주소(`/foo`)는 홈으로 본다. */
export function tabOf({ tab }: TabsParams): TabKey {
  return TAB_KEYS.find((key) => key === tab) ?? "home";
}

/** 주소에 적을 params — 홈도 `/home` 으로 적는다 (웹에서는 `/` 가 소개 페이지다). */
export function tabPath(params: TabsParams): { tab: TabKey } {
  return { tab: tabOf(params) };
}
