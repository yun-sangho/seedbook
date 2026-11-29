CREATE TABLE "seedbook"."goal_wish" (
	"id" uuid PRIMARY KEY NOT NULL,
	"goalId" uuid NOT NULL,
	"text" text NOT NULL,
	"writtenAt" timestamp (3),
	"doneAt" timestamp (3),
	"userId" text,
	"version" integer DEFAULT 1 NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"sortKey" text
);
--> statement-breakpoint
CREATE TABLE "seedbook"."portfolio_goal" (
	"id" uuid PRIMARY KEY NOT NULL,
	"portfolioId" uuid NOT NULL,
	"seq" integer NOT NULL,
	"stages" jsonb NOT NULL,
	"startValue" bigint,
	"startedAt" timestamp (3),
	"endedAt" timestamp (3),
	"plantKind" text,
	"userId" text,
	"version" integer DEFAULT 1 NOT NULL,
	"deletedAt" timestamp (3),
	"changeSeq" bigint DEFAULT 0 NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	"sortKey" text
);
--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ADD CONSTRAINT "goal_wish_goalId_portfolio_goal_id_fk" FOREIGN KEY ("goalId") REFERENCES "seedbook"."portfolio_goal"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."goal_wish" ADD CONSTRAINT "goal_wish_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ADD CONSTRAINT "portfolio_goal_portfolioId_portfolio_id_fk" FOREIGN KEY ("portfolioId") REFERENCES "seedbook"."portfolio"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_goal" ADD CONSTRAINT "portfolio_goal_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "goal_wish_goalId_idx" ON "seedbook"."goal_wish" USING btree ("goalId");--> statement-breakpoint
CREATE INDEX "goal_wish_userId_changeSeq_idx" ON "seedbook"."goal_wish" USING btree ("userId","changeSeq");--> statement-breakpoint
CREATE INDEX "portfolio_goal_portfolioId_idx" ON "seedbook"."portfolio_goal" USING btree ("portfolioId");--> statement-breakpoint
CREATE INDEX "portfolio_goal_userId_changeSeq_idx" ON "seedbook"."portfolio_goal" USING btree ("userId","changeSeq");