import { DEFAULT_NOTIFICATION_SETTINGS } from "@seedbook/domain/notifications";
import { openTestDb } from "@test/db/test-db";
import { afterAll, describe, expect, it } from "vitest";
import { readNotificationSettingsOf, writeNotificationSettings } from "./notification-settings";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

describe("account notification settings (real Postgres)", () => {
  it("are the defaults and not saved before the user chooses", async () => {
    const userId = await createTestUser();
    expect(await readNotificationSettingsOf(db, userId)).toEqual({
      settings: DEFAULT_NOTIFICATION_SETTINGS,
      saved: false,
    });
  });

  it("reads back what was written, and overwrites", async () => {
    const userId = await createTestUser();
    const first = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      mutedPortfolioIds: ["7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"],
    };
    await writeNotificationSettings(db, userId, first, new Date());
    const second = { ...first, driftRepeat: "weekly" as const, rebalancing: false, goal: false };
    await writeNotificationSettings(db, userId, second, new Date());
    expect(await readNotificationSettingsOf(db, userId)).toEqual({ settings: second, saved: true });
  });
});
