import { describe, expect, it } from "vitest";
import { backupAccountTag } from "./backup-ids";

describe("backupAccountTag", () => {
  it("is the same for the same account and different for another", async () => {
    expect(await backupAccountTag("user-a")).toBe(await backupAccountTag("user-a"));
    expect(await backupAccountTag("user-a")).not.toBe(await backupAccountTag("user-b"));
  });

  it("does not contain the user id", async () => {
    expect(await backupAccountTag("user-a")).toMatch(/^[0-9a-f]{64}$/);
  });
});
