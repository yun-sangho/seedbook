import { ACCOUNT_KINDS_BY_COUNTRY, LEGACY_ACCOUNT_KINDS } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { accountKindLabel, defaultAccountName } from "./account-kind";

describe("accountKindLabel", () => {
  it("names each KR account kind", () => {
    expect(
      ["general", "isa", "irp", "pension", "other"].map((kind) => accountKindLabel("KR", kind))
    ).toEqual(["일반 투자 계좌", "ISA 계좌", "IRP 계좌", "연금저축 계좌", "기타 계좌"]);
  });

  it("still names the legacy foreign kind", () => {
    expect(accountKindLabel("KR", "foreign")).toBe("해외 투자 계좌");
  });

  it("has a name of its own for every kind in the country table and every legacy kind", () => {
    const kinds = [...ACCOUNT_KINDS_BY_COUNTRY.KR.kinds, ...LEGACY_ACCOUNT_KINDS].filter(
      (kind) => kind !== "other"
    );
    for (const kind of kinds) expect(accountKindLabel("KR", kind)).not.toBe("기타 계좌");
  });

  it("calls an unknown kind other", () => {
    expect(accountKindLabel("KR", "crypto")).toBe("기타 계좌");
  });

  it("uses the KR names for a country it does not know yet", () => {
    expect(accountKindLabel("US", "isa")).toBe("ISA 계좌");
  });
});

describe("defaultAccountName", () => {
  it("is the kind name and a number", () => {
    expect(defaultAccountName("KR", "isa", 2)).toBe("ISA 계좌 2");
  });
});
