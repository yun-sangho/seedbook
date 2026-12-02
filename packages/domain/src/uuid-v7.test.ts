import { describe, expect, it } from "vitest";
import { UUID_PATTERN } from "./fields";
import { uuidv7 } from "./uuid-v7";

describe("uuidv7", () => {
  it("makes a uuid the sync layer accepts", () => {
    expect(UUID_PATTERN.test(uuidv7())).toBe(true);
  });

  it("marks version 7 and the RFC 9562 variant", () => {
    const id = uuidv7();
    expect(id[14]).toBe("7");
    expect("89ab").toContain(id[19]);
  });

  it("puts the millisecond time in the first 48 bits", () => {
    const at = Date.UTC(2026, 11, 2, 9, 30, 0, 123);
    const id = uuidv7(at);
    expect(Number.parseInt(id.replace(/-/g, "").slice(0, 12), 16)).toBe(at);
  });

  it("sorts later ids after earlier ones", () => {
    const earlier = uuidv7(Date.UTC(2026, 0, 1));
    const later = uuidv7(Date.UTC(2026, 0, 1, 0, 0, 0, 1));
    expect(earlier < later).toBe(true);
  });

  it("does not repeat within the same millisecond", () => {
    const at = Date.UTC(2026, 0, 1);
    const ids = new Set(Array.from({ length: 1000 }, () => uuidv7(at)));
    expect(ids.size).toBe(1000);
  });
});
