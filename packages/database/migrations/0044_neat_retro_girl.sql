ALTER TABLE "seedbook"."user" DROP CONSTRAINT "user_email_unique";--> statement-breakpoint
ALTER TABLE "seedbook"."user" DROP COLUMN "email";--> statement-breakpoint
ALTER TABLE "seedbook"."user" DROP COLUMN "emailVerified";