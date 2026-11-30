ALTER TABLE "seedbook"."investment_record" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "seedbook"."plant_harvest" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "seedbook"."investment_record" CASCADE;--> statement-breakpoint
DROP TABLE "seedbook"."plant_harvest" CASCADE;--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "accountId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "sortKey" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" DROP COLUMN "bigNotified";--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" DROP COLUMN "accountType";--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" DROP COLUMN "currency";--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" DROP COLUMN "initialInvestment";--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" DROP COLUMN "currentValue";--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" DROP COLUMN "note";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "note";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "goalAmount";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "growthStage";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "goalHistory";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "season";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "plantKind";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "wish";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "plantName";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "wishHistory";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "fruitGoal";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "stageGoals";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "stageBase";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" DROP COLUMN "driftSince";--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" DROP COLUMN "currency";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" DROP COLUMN "accountId";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" DROP COLUMN "accountName";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" DROP COLUMN "cashDelta";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" DROP COLUMN "result";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" DROP COLUMN "executedQuantity";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" DROP COLUMN "executedPrice";--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" DROP COLUMN "done";--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" DROP COLUMN "currency";--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" DROP COLUMN "memo";