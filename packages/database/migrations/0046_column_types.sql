ALTER TABLE "seedbook"."account" ALTER COLUMN "accessTokenExpiresAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."account" ALTER COLUMN "refreshTokenExpiresAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."account" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."account" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle" ALTER COLUMN "promotedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle" ALTER COLUMN "haltedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle_report" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."app_bundle_report" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."device_credential" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."device_credential" ALTER COLUMN "lastUsedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" ALTER COLUMN "portfolioId" SET DATA TYPE uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "writtenAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "doneAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account_snapshot" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account_snapshot" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account_snapshot" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account_snapshot" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."job_run" ALTER COLUMN "startedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."job_run" ALTER COLUMN "finishedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."legal_document" ALTER COLUMN "publishedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notice" ALTER COLUMN "pushedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notice" ALTER COLUMN "publishedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notice" ALTER COLUMN "publishedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."notice" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notice" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."notice_read" ALTER COLUMN "readAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "mutedPortfolioIds" SET DATA TYPE uuid[];--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "mutedPortfolioIds" SET DEFAULT ARRAY[]::uuid[];--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "startedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "endedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."push_device" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."push_device" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."push_device" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."push_device" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "portfolioId" SET DATA TYPE uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "rebalancingId" SET DATA TYPE uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "readAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "startedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "endedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "filledAmount" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "orderedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "priceAsOf" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."session" ALTER COLUMN "expiresAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."session" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."session" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."Stock" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."Stock" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."Stock" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."Stock" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."user" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_consent" ALTER COLUMN "agreedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "storageModeChosenAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "deletedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "createdAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."user_preference" ALTER COLUMN "updatedAt" SET DEFAULT now();--> statement-breakpoint
ALTER TABLE "seedbook"."verification" ALTER COLUMN "expiresAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."verification" ALTER COLUMN "createdAt" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "seedbook"."verification" ALTER COLUMN "updatedAt" SET DATA TYPE timestamp (3) with time zone;