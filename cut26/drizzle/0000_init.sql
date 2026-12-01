CREATE TABLE "day_logs" (
	"date" date PRIMARY KEY NOT NULL,
	"day_type" text DEFAULT 'normal' NOT NULL,
	"meals_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"water_stanleys" smallint DEFAULT 0 NOT NULL,
	"steps" integer,
	"sleep_hours" real,
	"energy" smallint,
	"soreness" smallint,
	"supplements_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sauna_min" smallint,
	"plunge_min" smallint,
	"contrast_rounds" smallint,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "engine_state" (
	"week_start" date PRIMARY KEY NOT NULL,
	"portion_level" smallint NOT NULL,
	"decision" text NOT NULL,
	"reason_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercise_catalog" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"primary_muscles" jsonb NOT NULL,
	"secondary_muscles" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exercise_swaps" (
	"session_id" integer NOT NULL,
	"from_key" text NOT NULL,
	"to_key" text NOT NULL,
	"same_movement" boolean DEFAULT false NOT NULL,
	CONSTRAINT "exercise_swaps_session_id_from_key_pk" PRIMARY KEY("session_id","from_key")
);
--> statement-breakpoint
CREATE TABLE "measurements" (
	"date" date PRIMARY KEY NOT NULL,
	"waist_in" real,
	"chest_in" real,
	"arm_in" real,
	"thigh_in" real
);
--> statement-breakpoint
CREATE TABLE "photos" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"angle" text NOT NULL,
	"blob_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"template_key" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "set_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" integer NOT NULL,
	"exercise_key" text NOT NULL,
	"set_index" smallint NOT NULL,
	"weight_lb" real NOT NULL,
	"reps" smallint NOT NULL,
	"rir" smallint,
	"is_makeup" boolean DEFAULT false NOT NULL,
	"client_id" text,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "set_logs_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weigh_ins" (
	"date" date PRIMARY KEY NOT NULL,
	"weight_lb" real NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exercise_swaps" ADD CONSTRAINT "exercise_swaps_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "set_logs" ADD CONSTRAINT "set_logs_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "photos_date_angle" ON "photos" USING btree ("date","angle");--> statement-breakpoint
CREATE INDEX "sessions_date" ON "sessions" USING btree ("date");--> statement-breakpoint
CREATE INDEX "set_logs_session" ON "set_logs" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "set_logs_exercise" ON "set_logs" USING btree ("exercise_key");