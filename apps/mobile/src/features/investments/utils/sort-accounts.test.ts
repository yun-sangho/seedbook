import { describe, expect, it } from "vitest";
import type { ValuedAccount } from "../types/types";
import { sortAccounts } from "./sort-accounts";

function account(id: string, value: number): ValuedAccount {
  return {
    id,
    accountName: id,
    country: "KR",
    accountKind: "isa",
    principal: 0,
    value,
    holdings: [],
    cashItems: [],
    color: "#000",
  };
}

const accounts = [account("a", 300), account("b", 100), account("c", 200)];

describe("sortAccounts", () => {
  it("orders by valuation high to low", () => {
    expect(sortAccounts(accounts, "evalDesc").map((a) => a.id)).toEqual(["a", "c", "b"]);
  });

  it("orders by valuation low to high", () => {
    expect(sortAccounts(accounts, "evalAsc").map((a) => a.id)).toEqual(["b", "c", "a"]);
  });

  it("does not mutate the input array", () => {
    const input = [...accounts];
    sortAccounts(input, "evalAsc");
    expect(input.map((a) => a.id)).toEqual(["a", "b", "c"]);
  });

  it("orders accounts with equal valuation by name", () => {
    const tied = [account("y", 100), account("x", 100), account("z", 50)];
    expect(sortAccounts(tied, "evalDesc").map((a) => a.id)).toEqual(["x", "y", "z"]);
    expect(sortAccounts(tied, "evalAsc").map((a) => a.id)).toEqual(["z", "x", "y"]);
  });
});
