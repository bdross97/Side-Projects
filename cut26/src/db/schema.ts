import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Dates are plan dates (America/Denver, 4 a.m. rollover) stored as SQL `date`
// in "YYYY-MM-DD" string mode. Timestamps are UTC instants.

export const weighIns = pgTable("weigh_ins", {
  date: date("date", { mode: "string" }).primaryKey(),
  weightLb: real("weight_lb").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const measurements = pgTable("measurements", {
  date: date("date", { mode: "string" }).primaryKey(),
  waistIn: real("waist_in"),
  chestIn: real("chest_in"),
  armIn: real("arm_in"),
  thighIn: real("thigh_in"),
});

export const photos = pgTable(
  "photos",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    angle: text("angle", { enum: ["front", "side", "back"] }).notNull(),
    blobUrl: text("blob_url").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("photos_date_angle").on(t.date, t.angle)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    date: date("date", { mode: "string" }).notNull(),
    templateKey: text("template_key").notNull(),
    status: text("status", { enum: ["planned", "done", "skipped", "partial"] })
      .notNull()
      .default("planned"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    notes: text("notes"),
    /** The session as served: deload, reduce, make-ups, swap prompts. */
    planJson: jsonb("plan_json"),
  },
  (t) => [index("sessions_date").on(t.date)],
);

export const setLogs = pgTable(
  "set_logs",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    exerciseKey: text("exercise_key").notNull(),
    setIndex: smallint("set_index").notNull(),
    /** Negative = assistance (assisted pull-ups). */
    weightLb: real("weight_lb").notNull(),
    /** Seconds for timed holds. */
    reps: smallint("reps").notNull(),
    /** 3 means 3 or more. */
    rir: smallint("rir"),
    isMakeup: boolean("is_makeup").notNull().default(false),
    /** Client-generated id so offline-queued logs can be retried without duplicating. */
    clientId: text("client_id").unique(),
    loggedAt: timestamp("logged_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("set_logs_session").on(t.sessionId),
    index("set_logs_exercise").on(t.exerciseKey),
  ],
);

export const exerciseSwaps = pgTable(
  "exercise_swaps",
  {
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    fromKey: text("from_key").notNull(),
    toKey: text("to_key").notNull(),
    sameMovement: boolean("same_movement").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.fromKey] })],
);

export const dayLogs = pgTable("day_logs", {
  date: date("date", { mode: "string" }).primaryKey(),
  dayType: text("day_type", { enum: ["normal", "restaurant", "dj", "holiday"] })
    .notNull()
    .default("normal"),
  /** { [slotKey]: { optionKey, done, onPlan?, note? } } */
  mealsJson: jsonb("meals_json").$type<Record<string, unknown>>().notNull().default({}),
  waterStanleys: smallint("water_stanleys").notNull().default(0),
  steps: integer("steps"),
  sleepHours: real("sleep_hours"),
  energy: smallint("energy"),
  soreness: smallint("soreness"),
  /** { [supplementKey]: boolean } */
  supplementsJson: jsonb("supplements_json").$type<Record<string, boolean>>().notNull().default({}),
  saunaMin: smallint("sauna_min"),
  plungeMin: smallint("plunge_min"),
  contrastRounds: smallint("contrast_rounds"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const engineState = pgTable("engine_state", {
  weekStart: date("week_start", { mode: "string" }).primaryKey(),
  portionLevel: smallint("portion_level").notNull(),
  decision: text("decision", {
    enum: ["hold", "down", "up", "not_enough_data", "adherence_gate", "diet_break", "seed", "override"],
  }).notNull(),
  reasonText: text("reason_text").notNull(),
  lossPct: real("loss_pct"),
  adherencePct: real("adherence_pct"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Mirror of the exercise catalog in /src/plan, upserted by the seed script. */
export const exerciseCatalog = pgTable("exercise_catalog", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  primaryMuscles: jsonb("primary_muscles").$type<string[]>().notNull(),
  secondaryMuscles: jsonb("secondary_muscles").$type<string[]>().notNull(),
});
