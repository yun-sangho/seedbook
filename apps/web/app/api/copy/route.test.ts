import { m } from "@seedbook/domain/copy";
import { describe, expect, it } from "vitest";
import { GET } from "./route";

function get(query = "", headers: Record<string, string> = {}) {
  return GET(new Request(`http://localhost/api/copy${query}`, { headers }));
}

describe("GET /api/copy", () => {
  it("returns the catalog texts with a version", async () => {
    const response = get("?locale=ko");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.locale).toBe("ko");
    expect(body.version).toMatch(/^[0-9a-f]{16}$/);
    expect(body.texts.settings_menu_title).toBe(m.settings_menu_title());
  });

  it("defaults to the base locale", async () => {
    expect((await get().json()).locale).toBe("ko");
  });

  it("answers 304 when the app already has that version", async () => {
    const { version } = await get().json();

    expect(get(`?version=${version}`).status).toBe(304);
  });

  it("answers 304 to a matching If-None-Match", () => {
    const etag = get().headers.get("etag") ?? "";

    expect(etag).toMatch(/^"copy-[0-9a-f]{16}"$/);
    expect(get("", { "if-none-match": etag }).status).toBe(304);
  });

  it("answers 200 for an older version", () => {
    expect(get("?version=0000000000000000").status).toBe(200);
  });

  it("asks clients to revalidate every time", () => {
    expect(get().headers.get("cache-control")).toBe("no-cache");
  });

  it("answers 404 for a locale without texts", () => {
    expect(get("?locale=xx").status).toBe(404);
    expect(get("?locale=../ko").status).toBe(404);
  });
});
