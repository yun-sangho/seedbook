import { describe, expect, it } from "vitest";
import { matchesVisibleText } from "./visible-match";

describe("matchesVisibleText", () => {
  it("finds a plain text by any part of it", () => {
    expect(matchesVisibleText("클라우드에 저장", "클라우드")).toBe(true);
  });

  it("ignores spaces and line breaks copied from the app", () => {
    expect(matchesVisibleText("클라우드에 저장할 때 받을 수 있어요", "저장할때\n받을")).toBe(true);
  });

  it("matches a value the app filled in", () => {
    expect(matchesVisibleText("{name}님의 계좌", "홍길동님의 계좌")).toBe(true);
  });

  it("matches the number in a plural", () => {
    expect(
      matchesVisibleText(
        "{n, plural, one {계좌 #개} other {계좌 #개}}를 연결했어요",
        "계좌 3개를 연결"
      )
    ).toBe(true);
  });

  it("matches any branch of a select", () => {
    expect(
      matchesVisibleText(
        "{mode, select, cloud {클라우드에} other {이 기기에}} 저장해요",
        "이 기기에 저장"
      )
    ).toBe(true);
  });

  it("matches a part that starts inside a filled value", () => {
    expect(matchesVisibleText("{notice}. 클라우드에 저장하면 좋아요", "었어요. 클라우드에")).toBe(
      true
    );
  });

  it("does not match text the template does not have", () => {
    expect(matchesVisibleText("{name}님의 계좌", "님의 포트폴리오")).toBe(false);
  });

  it("does not match a query that only a filled value could cover", () => {
    expect(matchesVisibleText("{name}님의 계좌", "삼성전자")).toBe(false);
  });

  it("is case-insensitive", () => {
    expect(matchesVisibleText("ISA 계좌", "isa")).toBe(true);
  });

  it("does not match a broken template", () => {
    expect(matchesVisibleText("{n, plural, one {", "plural")).toBe(false);
  });
});
