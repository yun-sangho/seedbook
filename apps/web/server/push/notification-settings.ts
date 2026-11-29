import { type Database, schema } from "@seedbook/database";
import {
  type NotificationSettings,
  readNotificationSettings,
} from "@seedbook/domain/notifications";
import { eq } from "drizzle-orm";

/**
 * 계정 알림 설정 (`/api/me/notification-settings`, `notification_setting`). 서버가 알림을 판단하므로 설정도 계정에
 * 하나다 — 모든 기기에 같이 적용된다. 행이 없으면 기본값이고 `saved: false` 로 알린다 (처음 여는 새 앱이 기기에
 * 있던 설정을 한 번 올린다).
 */

export interface StoredNotificationSettings {
  settings: NotificationSettings;
  saved: boolean;
}

export async function readNotificationSettingsOf(
  db: Database,
  userId: string
): Promise<StoredNotificationSettings> {
  const n = schema.notificationSetting;
  const [row] = await db
    .select({
      goal: n.goal,
      drift: n.drift,
      driftDays: n.driftDays,
      driftRepeat: n.driftRepeat,
      driftBig: n.driftBig,
      rebalancing: n.rebalancing,
      mutedPortfolioIds: n.mutedPortfolioIds,
    })
    .from(n)
    .where(eq(n.userId, userId));
  return { settings: readNotificationSettings(row ?? null), saved: row !== undefined };
}

export async function writeNotificationSettings(
  db: Database,
  userId: string,
  settings: NotificationSettings,
  now: Date
): Promise<void> {
  const n = schema.notificationSetting;
  const values = { ...settings, updatedAt: now };
  await db
    .insert(n)
    .values({ userId, ...values, createdAt: now })
    .onConflictDoUpdate({ target: n.userId, set: values });
}
