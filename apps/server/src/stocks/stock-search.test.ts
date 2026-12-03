import { describe, expect, it } from "vitest";
import { MAX_SEARCH_QUERY_LENGTH, searchTerm } from "./stock-search";

describe("searchTerm", () => {
  it("keeps the words as typed", () => {
    expect(searchTerm("삼성")).toBe("삼성");
  });

  it("drops every space", () => {
    expect(searchTerm("삼성 전자")).toBe("삼성전자");
    expect(searchTerm("KODEX  200\t미국")).toBe("KODEX200미국");
  });

  it("matches %, _ and \\ as typed, not as wildcards", () => {
    expect(searchTerm("5%")).toBe("5\\%");
    expect(searchTerm("a_b")).toBe("a\\_b");
    expect(searchTerm("a\\b")).toBe("a\\\\b");
  });

  it("searches nothing for spaces only", () => {
    expect(searchTerm("   ")).toBeNull();
    expect(searchTerm("")).toBeNull();
  });

  it(`searches nothing past ${MAX_SEARCH_QUERY_LENGTH} characters (longer than any stock name)`, () => {
    expect(searchTerm("가".repeat(MAX_SEARCH_QUERY_LENGTH))).not.toBeNull();
    expect(searchTerm("가".repeat(MAX_SEARCH_QUERY_LENGTH + 1))).toBeNull();
  });
});
