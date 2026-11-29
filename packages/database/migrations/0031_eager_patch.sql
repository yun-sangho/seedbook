CREATE TABLE "seedbook"."drift_notification_state" (
	"userId" text NOT NULL,
	"portfolioId" text NOT NULL,
	"driftSince" date,
	"lastOkOn" date,
	"notifiedDays" integer,
	"bigNotified" boolean DEFAULT false NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL,
	CONSTRAINT "drift_notification_state_pkey" PRIMARY KEY("userId","portfolioId")
);
--> statement-breakpoint
CREATE TABLE "seedbook"."notification_setting" (
	"userId" text PRIMARY KEY NOT NULL,
	"goal" boolean DEFAULT true NOT NULL,
	"drift" boolean DEFAULT true NOT NULL,
	"driftDays" integer DEFAULT 7 NOT NULL,
	"driftRepeat" text DEFAULT 'once' NOT NULL,
	"driftBig" boolean DEFAULT false NOT NULL,
	"rebalancing" boolean DEFAULT true NOT NULL,
	"mutedPortfolioIds" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" ADD CONSTRAINT "drift_notification_state_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ADD CONSTRAINT "notification_setting_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;