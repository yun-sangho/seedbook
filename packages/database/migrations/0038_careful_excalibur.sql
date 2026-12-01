CREATE TABLE "seedbook"."job_run" (
	"job" text NOT NULL,
	"slot" text NOT NULL,
	"status" text NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"startedAt" timestamp (3) NOT NULL,
	"finishedAt" timestamp (3),
	"error" text,
	CONSTRAINT "job_run_pkey" PRIMARY KEY("job","slot")
);
