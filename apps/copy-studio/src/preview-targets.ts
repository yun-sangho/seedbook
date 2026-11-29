import type { AppPage } from "@seedbook/copy/studio";

export interface PreviewTarget {
  id: string;
  title: string;
  path: string;
}

/** 바로 열 수 있는 화면 (주소에 `:id` 같은 자리가 없는 것). 모든 탭에 걸친 문구는 홈에서 본다. */
export function previewTargets(pages: readonly AppPage[]): PreviewTarget[] {
  return pages.flatMap((page) => {
    if (page.id === "Tabs") return [{ id: page.id, title: page.title, path: "/home" }];
    if (!page.path || page.path.includes(":") || page.path.includes("(")) return [];
    if (!page.path.startsWith("/") || page.id === "site") return [];
    return [{ id: page.id, title: page.title, path: page.path }];
  });
}
