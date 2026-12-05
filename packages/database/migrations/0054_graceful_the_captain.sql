CREATE TABLE "seedbook"."total_value_record" (
	"userId" text NOT NULL,
	"date" date NOT NULL,
	"occurredAt" timestamp (3) with time zone NOT NULL,
	"totalValue" bigint NOT NULL,
	"principal" bigint NOT NULL,
	"detail" jsonb NOT NULL,
	CONSTRAINT "total_value_record_pkey" PRIMARY KEY("userId","date")
);
--> statement-breakpoint
ALTER TABLE "seedbook"."total_value_record" ADD CONSTRAINT "total_value_record_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;