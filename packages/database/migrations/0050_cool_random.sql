CREATE TABLE "seedbook"."account_value_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"accountId" uuid NOT NULL,
	"portfolioId" uuid,
	"date" date NOT NULL,
	"occurredAt" timestamp (3) with time zone NOT NULL,
	"kind" text NOT NULL,
	"market" text,
	"ticker" text,
	"name" text,
	"before" double precision,
	"after" double precision,
	"totalValue" bigint,
	"createdAt" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seedbook"."account_value_event" ADD CONSTRAINT "account_value_event_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "account_value_event_userId_date_idx" ON "seedbook"."account_value_event" USING btree ("userId","date");--> statement-breakpoint
CREATE INDEX "account_value_event_accountId_date_idx" ON "seedbook"."account_value_event" USING btree ("accountId","date");--> statement-breakpoint
CREATE INDEX "account_value_event_portfolioId_date_idx" ON "seedbook"."account_value_event" USING btree ("portfolioId","date");