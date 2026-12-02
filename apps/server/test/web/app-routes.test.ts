import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { APP_SECTIONS, decideWebRoute } from "@seedbook/domain/app-routes";
import { describe, expect, it } from "vitest";

/** 서버가 최상위 주소로 주는 파일 (`public/`, `src/site/public-files.ts`). */
const PUBLIC_DIR = resolve(__dirname, "../../public");

/** public/ 의 최상위 이름 (확장자를 뗀 이름이 앱 경로와 겹칠 수 있다). */
function publicTopLevelNames(): string[] {
  return readdirSync(PUBLIC_DIR).map((name) => name.replace(/\..*$/, ""));
}

describe("app routes and the server share one domain", () => {
  const appSegments = APP_SECTIONS.map((section) => section.slice(1));

  it("keeps public files off the app section names (the server sends app paths to the landing page)", () => {
    expect(publicTopLevelNames().filter((name) => appSegments.includes(name))).toEqual([]);
  });

  it.each(readdirSync(PUBLIC_DIR))("leaves the public file /%s to the server", (name) => {
    expect(decideWebRoute(`/${name}`)).toEqual({ type: "pass" });
  });
});
