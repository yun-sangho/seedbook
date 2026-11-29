ALTER TABLE "seedbook"."push_notification_log" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ADD COLUMN "body" text;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ADD COLUMN "portfolioId" text;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ADD COLUMN "rebalancingId" text;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ADD COLUMN "readAt" timestamp (3);--> statement-breakpoint
CREATE INDEX "push_notification_log_userId_createdAt_idx" ON "seedbook"."push_notification_log" USING btree ("userId","createdAt");