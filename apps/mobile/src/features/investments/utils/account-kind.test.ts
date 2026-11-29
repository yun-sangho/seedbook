import { describe, expect, it } from "vitest";
import { accountKindLabel, defaultAccountName } from "./account-kind";

describe("accountKindLabel", () => {
  it("names each account kind", () => {
    expect(["general", "isa", "irp", "pension", "foreign"].map(accountKindLabel)).toEqual([
      "일반 투자 계좌",
      "ISA 계좌",
      "IRP 계좌",
      "연금저축 계좌",
      "해외 투자 계좌",
    ]);
  });

  it("calls an unknown kind other", () => {
    expect(accountKindLabel("crypto")).toBe("기타 계좌");
  });
});

describe("defaultAccountName", () => {
  it("is the kind name and a number", () => {
    expect(defaultAccountName("isa", 2)).toBe("ISA 계좌 2");
  });
});
