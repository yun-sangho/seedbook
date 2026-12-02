-- Custom SQL migration file, put your code below! --
-- 알림 표의 포트폴리오·리밸런싱 id 칸 text → uuid (칸 타입 정리, 2026-12 사용자 결정으로 --custom 1회 예외).
-- drizzle-kit 은 SET DATA TYPE 을 USING 없이 만들어 text → uuid 가 실패한다. 다음 생성 마이그레이션(0046)도 같은
-- SET DATA TYPE 을 다시 적지만 이미 uuid 라 아무것도 하지 않는다.
-- 서버 포트폴리오·리밸런싱 id 는 레코드 표 칸이 uuid 라 모두 UUID 다. 그래도 UUID 가 아닌 값이 남아 있으면 변환이
-- 실패하므로 먼저 비운다: 알림 기록의 화면 링크는 null, 이탈 상태 행은 지운다 (다음 장 마감 작업이 다시 만든다),
-- 끈 포트폴리오 목록에서는 뺀다.
UPDATE "seedbook"."push_notification_log" SET "portfolioId" = NULL WHERE "portfolioId" !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
UPDATE "seedbook"."push_notification_log" SET "rebalancingId" = NULL WHERE "rebalancingId" !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
DELETE FROM "seedbook"."drift_notification_state" WHERE "portfolioId" !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';--> statement-breakpoint
UPDATE "seedbook"."notification_setting" SET "mutedPortfolioIds" = ARRAY(SELECT id FROM unnest("mutedPortfolioIds") AS id WHERE id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') WHERE NOT ("mutedPortfolioIds" <@ ARRAY(SELECT id FROM unnest("mutedPortfolioIds") AS id WHERE id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'));--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "portfolioId" SET DATA TYPE uuid USING "portfolioId"::uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."push_notification_log" ALTER COLUMN "rebalancingId" SET DATA TYPE uuid USING "rebalancingId"::uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."drift_notification_state" ALTER COLUMN "portfolioId" SET DATA TYPE uuid USING "portfolioId"::uuid;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "mutedPortfolioIds" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "mutedPortfolioIds" SET DATA TYPE uuid[] USING "mutedPortfolioIds"::uuid[];--> statement-breakpoint
ALTER TABLE "seedbook"."notification_setting" ALTER COLUMN "mutedPortfolioIds" SET DEFAULT ARRAY[]::uuid[];
