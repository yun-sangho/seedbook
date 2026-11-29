CREATE TABLE "seedbook"."rebalancing_account" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rebalancingId" uuid NOT NULL,
	"accountId" text NOT NULL,
	"accountName" text NOT NULL,
	"cashDelta" bigint NOT NULL,
	"result" jsonb,
	"userId" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"sortKey" text
);
--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."cash_item" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "accountType" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "currency" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "initialInvestment" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "currentValue" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "note" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "driftDays" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "note" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "driftMode" SET DEFAULT 'relative';--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "currency" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_allocation" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "accountId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "accountName" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "cashDelta" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "done" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "currency" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "memo" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "userId" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."stock_holding" ALTER COLUMN "changeSeq" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ADD COLUMN "accountKind" text DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."investment_account" ADD COLUMN "principal" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ADD COLUMN "scope" text DEFAULT 'account' NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ADD COLUMN "accountId" text;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ADD COLUMN "status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ADD CONSTRAINT "rebalancing_account_rebalancingId_rebalancing_id_fk" FOREIGN KEY ("rebalancingId") REFERENCES "seedbook"."rebalancing"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ADD CONSTRAINT "rebalancing_account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "rebalancing_account_rebalancingId_idx" ON "seedbook"."rebalancing_account" USING btree ("rebalancingId");--> statement-breakpoint
CREATE INDEX "rebalancing_account_userId_changeSeq_idx" ON "seedbook"."rebalancing_account" USING btree ("userId","changeSeq");