CREATE TABLE "seedbook"."notice" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"url" text,
	"push" boolean DEFAULT false NOT NULL,
	"pushedAt" timestamp (3),
	"publishedAt" timestamp (3) DEFAULT now() NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seedbook"."notice_read" (
	"userId" text NOT NULL,
	"noticeId" text NOT NULL,
	"readAt" timestamp (3) NOT NULL,
	CONSTRAINT "notice_read_pkey" PRIMARY KEY("userId","noticeId")
);
--> statement-breakpoint
ALTER TABLE "seedbook"."notice_read" ADD CONSTRAINT "notice_read_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "seedbook"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "seedbook"."notice_read" ADD CONSTRAINT "notice_read_noticeId_notice_id_fk" FOREIGN KEY ("noticeId") REFERENCES "seedbook"."notice"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "notice_publishedAt_idx" ON "seedbook"."notice" USING btree ("publishedAt");