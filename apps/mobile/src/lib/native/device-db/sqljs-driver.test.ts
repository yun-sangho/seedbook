// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { openSqlJsDriver, wantsDevSqlite, wantsDevSqliteFailure } from "./sqljs-driver";

describe("wantsDevSqlite", () => {
  it("uses WASM SQLite by default on the development server", () => {
    expect(wantsDevSqlite({ cookie: "", nodeEnv: "development" })).toBe(true);
  });

  it("falls back to localStorage in development when the cookie asks for it", () => {
    const cookie = "a=1; seedbook.deviceDb=local";

    expect(wantsDevSqlite({ cookie, nodeEnv: "development" })).toBe(false);
  });

  it("never uses it in a production build, even with the cookie", () => {
    const cookie = "seedbook.deviceDb=sqlite";

    expect(wantsDevSqlite({ cookie, nodeEnv: "production" })).toBe(false);
  });

  it("stays opt-in under test so unit tests keep localStorage", () => {
    expect(wantsDevSqlite({ cookie: "", nodeEnv: "test" })).toBe(false);
    expect(wantsDevSqlite({ cookie: "seedbook.deviceDb=sqlite", nodeEnv: "test" })).toBe(true);
  });
});

describe("wantsDevSqliteFailure", () => {
  const cookie = "a=1; seedbook.deviceDb=fail";

  it("uses WASM SQLite and fails to open it when the cookie asks for a failure", () => {
    expect(wantsDevSqlite({ cookie, nodeEnv: "development" })).toBe(true);
    expect(wantsDevSqliteFailure({ cookie, nodeEnv: "development" })).toBe(true);
    expect(wantsDevSqliteFailure({ cookie, nodeEnv: "test" })).toBe(true);
  });

  it("opens normally without the cookie", () => {
    expect(wantsDevSqliteFailure({ cookie: "", nodeEnv: "development" })).toBe(false);
  });

  it("never fails a production build, even with the cookie", () => {
    expect(wantsDevSqliteFailure({ cookie, nodeEnv: "production" })).toBe(false);
  });

  it("makes opening the database throw", async () => {
    // biome-ignore lint/suspicious/noDocumentCookie: 실패를 흉내 내는 개발용 쿠키를 둔다
    document.cookie = "seedbook.deviceDb=fail; path=/";
    try {
      await expect(openSqlJsDriver()).rejects.toThrow("seedbook.deviceDb=fail");
    } finally {
      // biome-ignore lint/suspicious/noDocumentCookie: 위에서 둔 쿠키를 지운다
      document.cookie = "seedbook.deviceDb=; path=/; max-age=0";
    }
  });
});
