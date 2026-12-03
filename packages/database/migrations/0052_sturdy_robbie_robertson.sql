CREATE TABLE "seedbook"."account_value_record" (
	"id" uuid PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"accountId" uuid NOT NULL,
	"occurredAt" timestamp (3) with time zone NOT NULL,
	"totalValue" bigint NOT NULL,
	"detail" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seedbook"."portfolio_value_record" (
	"id" uuid PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"portfolioId" uuid NOT NULL,
	"occurredAt" timestamp (3) with time zone NOT NULL,
	"totalValue" bigint NOT NULL,
	"detail" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seedbook"."account_value_record" ADD CONSTRAINT "account_value_record_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_value_record" ADD CONSTRAINT "portfolio_value_record_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "account_value_record_userId_occurredAt_idx" ON "seedbook"."account_value_record" USING btree ("userId","occurredAt");--> statement-breakpoint
CREATE INDEX "portfolio_value_record_userId_occurredAt_idx" ON "seedbook"."portfolio_value_record" USING btree ("userId","occurredAt");