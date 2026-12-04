-- Drop whatever the current primary key on weigh_ins is called (Postgres default: weigh_ins_pkey).
DO $$
DECLARE pk text;
BEGIN
  SELECT constraint_name INTO pk FROM information_schema.table_constraints
  WHERE table_schema = 'public' AND table_name = 'weigh_ins' AND constraint_type = 'PRIMARY KEY';
  IF pk IS NOT NULL AND pk <> 'weigh_ins_date_fasted_pk' THEN
    EXECUTE format('ALTER TABLE "weigh_ins" DROP CONSTRAINT %I', pk);
  END IF;
END $$;--> statement-breakpoint
ALTER TABLE "weigh_ins" ADD CONSTRAINT "weigh_ins_date_fasted_pk" PRIMARY KEY("date","fasted");
