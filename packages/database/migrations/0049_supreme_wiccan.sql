CREATE TABLE "seedbook"."portfolio_snapshot" (
	"portfolioId" uuid NOT NULL,
	"userId" text NOT NULL,
	"date" date NOT NULL,
	"totalValue" bigint NOT NULL,
	"createdAt" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "portfolio_snapshot_pkey" PRIMARY KEY("portfolioId","date")
);
--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_snapshot" ADD CONSTRAINT "portfolio_snapshot_portfolioId_portfolio_id_fk" FOREIGN KEY ("portfolioId") REFERENCES "seedbook"."portfolio"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."portfolio_snapshot" ADD CONSTRAINT "portfolio_snapshot_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "portfolio_snapshot_userId_date_idx" ON "seedbook"."portfolio_snapshot" USING btree ("userId","date");