CREATE TABLE "cardio_logs" (
	"date" date PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"minutes" smallint,
	"completed" boolean DEFAULT false NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meal_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"slot" text NOT NULL,
	"option_key" text,
	"custom_text" text,
	"protein_g" real NOT NULL,
	"eaten_at" timestamp with time zone NOT NULL,
	"eaten_at_source" text DEFAULT 'tap' NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_edits" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"edited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"change_json" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "day_logs" ADD COLUMN "sauna_done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "day_logs" ADD COLUMN "plunge_done" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "measured_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "measurements" ADD COLUMN "fasted" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "finished_reason" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD COLUMN "weighed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD COLUMN "fasted" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD COLUMN "time_source" text DEFAULT 'tap' NOT NULL;--> statement-breakpoint
ALTER TABLE "session_edits" ADD CONSTRAINT "session_edits_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "meal_logs_date_slot" ON "meal_logs" USING btree ("date","slot");--> statement-breakpoint
CREATE INDEX "session_edits_session" ON "session_edits" USING btree ("session_id");--> statement-breakpoint
UPDATE "weigh_ins" SET "weighed_at" = "created_at" WHERE "weighed_at" IS NULL;--> statement-breakpoint
UPDATE "sessions" SET "updated_at" = COALESCE("ended_at", "started_at", "updated_at");--> statement-breakpoint
UPDATE "sessions" SET "finished_reason" = CASE WHEN "status" = 'done' THEN 'finished' ELSE 'finished_early' END WHERE "status" IN ('done', 'partial') AND "finished_reason" IS NULL;--> statement-breakpoint
UPDATE "day_logs" SET "sauna_done" = true WHERE COALESCE("sauna_min", 0) > 0;--> statement-breakpoint
UPDATE "day_logs" SET "plunge_done" = true WHERE COALESCE("plunge_min", 0) > 0;--> statement-breakpoint
INSERT INTO "meal_logs" ("date", "slot", "option_key", "protein_g", "eaten_at", "eaten_at_source")
SELECT d."date", m.key,
  CASE m.key WHEN 'morning' THEN 'coffee_ghost' WHEN 'meal1' THEN 'eggs_on_daves' WHEN 'meal2' THEN 'prep_bowl'
    WHEN 'post_workout' THEN 'shake_fruit' WHEN 'dinner' THEN 'protein_veg_starch' WHEN 'evening_snack' THEN 'apple_pb' END,
  CASE m.key WHEN 'morning' THEN 0 WHEN 'meal1' THEN 45 WHEN 'meal2' THEN 50 WHEN 'post_workout' THEN 30
    WHEN 'dinner' THEN 50 WHEN 'evening_snack' THEN 4 END,
  d."updated_at", 'tap'
FROM "day_logs" d, jsonb_each(d."meals_json") m
WHERE m.key IN ('morning', 'meal1', 'meal2', 'post_workout', 'dinner', 'evening_snack')
  AND jsonb_typeof(m.value) = 'object' AND (m.value->>'done') = 'true'
ON CONFLICT ("date", "slot") DO NOTHING;
