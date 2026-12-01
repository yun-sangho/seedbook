import { legalDocumentTitle } from "@mobile/lib/legal-documents";
import { BUNDLED_APP_API_BASE_URL } from "@mobile/lib/native/bundled-app-api";
import { m } from "@seedbook/domain/copy";
import OG_IMAGE_ALT from "./opengraph-image.alt.txt?raw";
import { SITE_BASE, type SitePage } from "./pages";

/**
 * 페이지마다 `<head>` 에 넣는 제목·설명·공유 미리보기(Open Graph·X). 빌드가 미리 그릴 때 넣는다
 * (`entry-server.tsx`) — 공유 미리보기를 읽는 봇은 스크립트를 돌리지 않는다.
 */

/** 공유 미리보기 그림은 절대 주소여야 한다 — 운영 사이트 주소 (번들 앱이 부르는 서버와 같다). */
const SITE_ORIGIN = BUNDLED_APP_API_BASE_URL;
const OG_IMAGE = { path: `${SITE_BASE}opengraph-image.png`, width: 1200, height: 630 };

interface PageMeta {
  title: string;
  description: string;
  /** 소개 페이지만 — 사이트 종류·언어. */
  website: boolean;
}

function pageMeta(page: SitePage): PageMeta {
  switch (page.kind) {
    case "home":
      return {
        title: m.site_home_meta_title(),
        description: m.site_home_meta_description(),
        website: true,
      };
    case "legal":
      return {
        title: m.site_legal_meta_title({ title: legalDocumentTitle(page.document) }),
        description: m.site_meta_app_description(),
        website: false,
      };
    case "not-found":
      return {
        title: m.site_meta_app_title(),
        description: m.site_meta_app_description(),
        website: false,
      };
  }
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"]/g, (char) => ESCAPES[char] ?? char);
}

function meta(attribute: "name" | "property", key: string, content: string | number): string {
  return `<meta ${attribute}="${key}" content="${escapeHtml(String(content))}" />`;
}

/** 이 페이지의 `<head>` 태그들 (HTML). */
export function pageHead(page: SitePage): string {
  const { title, description, website } = pageMeta(page);
  const image = `${SITE_ORIGIN}${OG_IMAGE.path}`;
  const alt = OG_IMAGE_ALT.trim();
  return [
    `<title>${escapeHtml(title)}</title>`,
    meta("name", "description", description),
    meta("property", "og:title", title),
    meta("property", "og:description", description),
    ...(website ? [meta("property", "og:locale", "ko_KR")] : []),
    meta("property", "og:image", image),
    meta("property", "og:image:type", "image/png"),
    meta("property", "og:image:width", OG_IMAGE.width),
    meta("property", "og:image:height", OG_IMAGE.height),
    meta("property", "og:image:alt", alt),
    ...(website ? [meta("property", "og:type", "website")] : []),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:title", title),
    meta("name", "twitter:description", description),
    meta("name", "twitter:image", image),
    meta("name", "twitter:image:alt", alt),
    meta("name", "twitter:image:type", "image/png"),
    meta("name", "twitter:image:width", OG_IMAGE.width),
    meta("name", "twitter:image:height", OG_IMAGE.height),
  ].join("\n    ");
}
