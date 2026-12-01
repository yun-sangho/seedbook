import { describe, expect, it } from "vitest";
import { MAX_SEARCH_QUERY_LENGTH, searchPattern } from "./stock-search";

describe("searchPattern", () => {
  it("matches the words anywhere in the name or code", () => {
    expect(searchPattern("삼성")).toBe("%삼성%");
  });

  it("matches %, _ and \\ as typed, not as wildcards", () => {
    expect(searchPattern("5%")).toBe("%5\\%%");
    expect(searchPattern("a_b")).toBe("%a\\_b%");
    expect(searchPattern("a\\b")).toBe("%a\\\\b%");
  });

  it(`searches nothing past ${MAX_SEARCH_QUERY_LENGTH} characters (longer than any stock name)`, () => {
    expect(searchPattern("가".repeat(MAX_SEARCH_QUERY_LENGTH))).not.toBeNull();
    expect(searchPattern("가".repeat(MAX_SEARCH_QUERY_LENGTH + 1))).toBeNull();
  });
});
