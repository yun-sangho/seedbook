import { describe, expect, it } from "vitest";
import { markCopyValue, splitMarkedCopy } from "./copy-marks";

describe("splitMarkedCopy", () => {
  it("splits a sentence into plain and marked parts in order", () => {
    const text = `${markCopyValue("ISA")}은(는) 지금 ${markCopyValue("성장형")}에 연결돼 있어요.`;
    expect(splitMarkedCopy(text)).toEqual([
      { text: "ISA", marked: true },
      { text: "은(는) 지금 ", marked: false },
      { text: "성장형", marked: true },
      { text: "에 연결돼 있어요.", marked: false },
    ]);
  });

  it("returns the whole text as one plain part when nothing is marked", () => {
    expect(splitMarkedCopy("기준 벗어남")).toEqual([{ text: "기준 벗어남", marked: false }]);
  });

  it("joins back to the text without marks", () => {
    const text = `비중 20% → ${markCopyValue("15%~25%")} 밖이면 기준 벗어남`;
    expect(
      splitMarkedCopy(text)
        .map((p) => p.text)
        .join("")
    ).toBe("비중 20% → 15%~25% 밖이면 기준 벗어남");
  });

  it("drops a mark character inside a value so it cannot shift the parts", () => {
    expect(splitMarkedCopy(`${markCopyValue("a\u0001b")}!`)).toEqual([
      { text: "ab", marked: true },
      { text: "!", marked: false },
    ]);
  });
});
