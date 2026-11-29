import { describe, expect, it } from "vitest";
import { NEW_ACCOUNT_KINDS } from "./constants";

describe("NEW_ACCOUNT_KINDS", () => {
  it("offers the domestic account kinds and not the overseas one", () => {
    expect(NEW_ACCOUNT_KINDS).toEqual(["general", "isa", "irp", "pension"]);
  });
});
