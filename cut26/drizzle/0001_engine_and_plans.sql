ALTER TABLE "engine_state" ADD COLUMN "loss_pct" real;--> statement-breakpoint
ALTER TABLE "engine_state" ADD COLUMN "adherence_pct" real;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "plan_json" jsonb;