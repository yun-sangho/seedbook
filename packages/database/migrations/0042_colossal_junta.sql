CREATE TABLE "seedbook"."rebalancing" (
	"id" uuid PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"portfolioId" uuid NOT NULL,
	"portfolioName" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"startedAt" timestamp (3) NOT NULL,
	"endedAt" timestamp (3),
	"stopReason" text,
	"deletedAt" timestamp (3),
	"changeSeq" bigint NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seedbook"."rebalancing_account" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rebalancingId" uuid NOT NULL,
	"accountId" uuid NOT NULL,
	"accountName" text NOT NULL,
	"startCash" bigint NOT NULL,
	"tradableAmount" bigint NOT NULL,
	"applied" boolean DEFAULT false NOT NULL,
	"userId" text NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seedbook"."rebalancing_order" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rebalancingTaskId" uuid NOT NULL,
	"quantity" double precision NOT NULL,
	"price" double precision NOT NULL,
	"filledQuantity" double precision DEFAULT 0 NOT NULL,
	"filledAmount" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"orderedAt" timestamp (3) NOT NULL,
	"userId" text NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seedbook"."rebalancing_task" (
	"id" uuid PRIMARY KEY NOT NULL,
	"rebalancingAccountId" uuid NOT NULL,
	"allocationId" uuid NOT NULL,
	"market" text NOT NULL,
	"ticker" text NOT NULL,
	"name" text NOT NULL,
	"targetPercent" double precision NOT NULL,
	"startQuantity" double precision NOT NULL,
	"action" text NOT NULL,
	"amount" bigint NOT NULL,
	"price" double precision,
	"quantity" double precision,
	"priceAsOf" timestamp (3),
	"priceKind" text,
	"resultPrice" double precision,
	"userId" text NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing" ADD CONSTRAINT "rebalancing_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ADD CONSTRAINT "rebalancing_account_rebalancingId_rebalancing_id_fk" FOREIGN KEY ("rebalancingId") REFERENCES "seedbook"."rebalancing"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_account" ADD CONSTRAINT "rebalancing_account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ADD CONSTRAINT "rebalancing_order_rebalancingTaskId_rebalancing_task_id_fk" FOREIGN KEY ("rebalancingTaskId") REFERENCES "seedbook"."rebalancing_task"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_order" ADD CONSTRAINT "rebalancing_order_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ADD CONSTRAINT "rebalancing_task_rebalancingAccountId_rebalancing_account_id_fk" FOREIGN KEY ("rebalancingAccountId") REFERENCES "seedbook"."rebalancing_account"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."rebalancing_task" ADD CONSTRAINT "rebalancing_task_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "rebalancing_userId_status_idx" ON "seedbook"."rebalancing" USING btree ("userId","status");--> statement-breakpoint
CREATE INDEX "rebalancing_userId_changeSeq_idx" ON "seedbook"."rebalancing" USING btree ("userId","changeSeq");--> statement-breakpoint
CREATE INDEX "rebalancing_account_rebalancingId_idx" ON "seedbook"."rebalancing_account" USING btree ("rebalancingId");--> statement-breakpoint
CREATE INDEX "rebalancing_account_userId_changeSeq_idx" ON "seedbook"."rebalancing_account" USING btree ("userId","changeSeq");--> statement-breakpoint
CREATE INDEX "rebalancing_order_rebalancingTaskId_idx" ON "seedbook"."rebalancing_order" USING btree ("rebalancingTaskId");--> statement-breakpoint
CREATE INDEX "rebalancing_order_userId_changeSeq_idx" ON "seedbook"."rebalancing_order" USING btree ("userId","changeSeq");--> statement-breakpoint
CREATE INDEX "rebalancing_task_rebalancingAccountId_idx" ON "seedbook"."rebalancing_task" USING btree ("rebalancingAccountId");--> statement-breakpoint
CREATE INDEX "rebalancing_task_userId_changeSeq_idx" ON "seedbook"."rebalancing_task" USING btree ("userId","changeSeq");