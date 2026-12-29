import { Bed, Camera, CheckCheck, Dumbbell, Skull, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Alert, Badge, Card, PageHeader, Rule, Screen, Why } from "@/components/ui";
import { resolveSession } from "@/engine/queue";
import { resolvePlanDay } from "@/engine/today";
import { COPY } from "@/lib/copy";
import { formatLevel, formatPrescription, formatRest } from "@/lib/format";
import { formatClock, formatShort, formatTime, isIsoDate, planDate } from "@/lib/time";
import { baseline, exercises, mealSlots, portionLevels, sessionTemplates } from "@/plan";
import { getTodayData } from "@/server/today";
import { BeginButton } from "./_today/BeginButton";
import { CardioCard, RecoveryChecks } from "./_today/CardioRecovery";
import { DayPanel, type DayState } from "./_today/DayPanel";
import { MealPlanner } from "./_today/MealPlanner";
import { StartDay1 } from "./_today/StartDay1";
import { WeighIn } from "./_today/WeighIn";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { date: dateParam } = await searchParams;
  const realToday = planDate(new Date());
  // ?date=YYYY-MM-DD previews any plan day.
  const date = typeof dateParam === "string" && isIsoDate(dateParam) ? dateParam : realToday;
  const previewing = date !== realToday;

  const data = await getTodayData(date);
  const start = data.settings.start_date;
  const day = resolvePlanDay(date, data.level.level, { startDate: start, dietBreak: data.level.dietBreak });
  const levelDef = portionLevels.find((l) => l.level === data.level.level)!;
  const hasBaseline = data.settings.start_weight_lb != null;
  const lightsOut = formatClock(data.settings.lights_out).replace(/ [ap]\.m\.$/, "");
  const gymTime = day.schedule.timing === "morning" ? "Morning" : formatClock(data.settings.weekday_gym_time);
  const q = data.queue;
  const plan = data.preview;
  const log = data.dayLog;

  const weekLine =
    day.status === "pre_start"
      ? day.daysUntilStart === 1
        ? "Starts tomorrow"
        : `Starts in ${day.daysUntilStart} days`
      : day.status === "phase2"
        ? "Phase 2"
        : `Week ${day.week} of ${day.totalWeeks}`;

  const dayState: DayState = {
    dayType: log?.dayType ?? "normal",
    mealsJson: (log?.mealsJson ?? {}) as DayState["mealsJson"],
    waterStanleys: log?.waterStanleys ?? 0,
    steps: log?.steps ?? null,
    sleepHours: log?.sleepHours ?? null,
    energy: log?.energy ?? null,
    soreness: log?.soreness ?? null,
    supplementsJson: log?.supplementsJson ?? {},
  };

  const changes: string[] = [];
  if (q?.missedEarlier && q.serve) changes.push(COPY.missedSession);
  if (q?.toSkip.length)
    changes.push(`Not enough days left this week. Dropped: ${q.toSkip.map((k) => sessionTemplates[k].name).join(", ")}. No backlog.`);
  if (q?.reordered) changes.push("Lower yesterday, so an upper session comes first today.");
  if (plan?.exercises.some((e) => e.makeupSets > 0)) changes.push("Make-up sets added for work you missed last time (max +2 per muscle).");
  if (data.recovery.reduce) changes.push(`${data.recovery.reason} ${data.recovery.text}`);

  const firstMeal = [...data.meals].filter((m) => m.slot !== "morning").sort((a, b) => a.eatenAt - b.eatenAt)[0];
  const dayType: "training" | "rest" | "dj" =
    log?.dayType === "dj" ? "dj" : plan || data.existing ? "training" : "rest";
  const c = day.schedule.cardio;
  const cardioRec =
    c.kind === "stairmaster"
      ? { text: `Stairmaster ${c.minutes} min, level 7 to 8`, type: "stairmaster" as const, minutes: c.minutes ?? 20 }
      : c.kind === "incline_walk_or_steps"
        ? { text: "Incline walk 30 to 40 min OR 8k steps outside", type: "incline_walk" as const, minutes: 35 }
        : null;

  const preStartSession = day.status === "pre_start" ? resolveSession(start, start, []).serve : null;

  return (
    <Screen active="/">
      <PageHeader title={COPY.today.title} sub={COPY.today.sub} />

      <div className="slab flex items-end justify-between gap-3 p-4">
        <div>
          <p className="head text-sm text-ash">
            {formatShort(date)}
            {previewing && " (preview)"}
          </p>
          <p className="head mt-1 text-[34px] text-bone">{weekLine}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {day.status === "phase1" && <Badge>Phase 1</Badge>}
          {day.isDeload && <Badge tone="blood">Deload</Badge>}
          <Badge tone={data.level.level === 0 ? "default" : "blood"}>{formatLevel(data.level.level)}</Badge>
        </div>
      </div>

      {data.dbStatus !== "ok" && <Alert>{data.dbStatus === "not_configured" ? COPY.noDb : COPY.dbError}</Alert>}

      {data.dbStatus === "ok" && !hasBaseline && (
        <StartDay1 plannedStart={start} expected={baseline.expectedStartWeightLb} />
      )}

      {hasBaseline && date === start && data.day1Photos < 3 && (
        <Link href="/checkin?photos=1" className="slab flex min-h-16 items-center gap-3 p-4">
          <Camera size={24} strokeWidth={2.5} className="text-blood" aria-hidden />
          <span className="head text-xl text-bone">Add Day 1 photos</span>
          <span className="num ml-auto text-ash">{data.day1Photos}/3</span>
        </Link>
      )}

      {hasBaseline && (
        <WeighIn
          date={date}
          readings={data.weighIns}
          last={data.lastWeighIn?.weightLb ?? null}
          firstMealAt={firstMeal?.eatenAt ?? null}
          firstMealName={firstMeal ? (mealSlots.find((m) => m.key === firstMeal.slot)?.name ?? "a meal") : null}
        />
      )}

      {changes.length > 0 && (
        <Card title="Changed today" icon={TriangleAlert} tone="blood">
          <ul className="space-y-2 text-bone">
            {changes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Card>
      )}

      {/* Workout */}
      {data.existing && q?.serve ? (
        <Card
          title={sessionTemplates[q.serve].name}
          icon={Dumbbell}
          tone={data.existing.status === "planned" ? "blood" : "default"}
          right={
            data.existing.status !== "planned" ? (
              <Badge tone="acid">{data.existing.status === "done" ? "Done" : "Partial"}</Badge>
            ) : undefined
          }
        >
          {data.existing.lateStart && <Alert>Late session. Protect bedtime.</Alert>}
          {data.existing.startedAt && (
            <p className="num text-sm text-ash">
              Started {formatTime(data.existing.startedAt)}
              {data.existing.endedAt
                ? `, ended ${formatTime(data.existing.endedAt)} (${Math.round((data.existing.endedAt - data.existing.startedAt) / 60000)} min)`
                : ". End it from the workout screen."}
            </p>
          )}
          <Link
            href={`/workout/${data.existing.id}`}
            className="slam head mt-3 flex min-h-16 w-full items-center justify-center border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000]"
          >
            {data.existing.status === "planned" ? "Resume workout" : "Review or edit"}
          </Link>
        </Card>
      ) : plan ? (
        <Card
          title={sessionTemplates[plan.templateKey].name}
          icon={Dumbbell}
          tone="blood"
          right={<span className="num text-sm text-ash">~{sessionTemplates[plan.templateKey].minutes} min</span>}
        >
          <p className="head text-lg text-bone">{sessionTemplates[plan.templateKey].focus}</p>
          <p className="mt-1 text-sm text-ash">
            Gym: {gymTime}
            {gymTime.endsWith(".") ? " " : ". "}
            {plan.deload ? "Deload: stop at 3 reps in reserve." : "Every set at 1 to 2 reps in reserve."}
          </p>
          <ol className="mt-3 divide-y-2 divide-edge border-y-2 border-edge">
            {plan.exercises.map((p, i) => {
              const ex = exercises[p.exerciseKey];
              return (
                <li key={`${p.exerciseKey}-${i}`} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="text-bone">
                    {ex.name}
                    {p.makeupSets > 0 && (
                      <span className="head ml-2 border border-blood px-1 text-xs text-bone">+{p.makeupSets} make-up</span>
                    )}
                    {p.superset && <span className="head ml-2 text-xs text-ash">superset</span>}
                  </span>
                  <span className="num shrink-0 text-sm text-ash">
                    {formatPrescription(p, ex)} · {formatRest(p.restSec)}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-bone">Then: {day.schedule.cardio.text}</p>
          {date === realToday ? (
            <BeginButton date={date} />
          ) : (
            <p className="mt-3 text-sm text-ash">Preview only. Start it on the day.</p>
          )}
        </Card>
      ) : day.schedule.kind === "lift" && day.status !== "pre_start" && q ? (
        <Card title="Lifting done" icon={CheckCheck}>
          <p className="text-bone">
            This week&apos;s sessions are done or dropped. {day.schedule.cardio.text} and recover.
          </p>
        </Card>
      ) : preStartSession ? (
        <Card title="Day 1 session" icon={Dumbbell}>
          <p className="text-bone">
            {sessionTemplates[preStartSession].name}: {sessionTemplates[preStartSession].focus}. Sessions run as a
            queue, so Day 1 opens with Upper A.
          </p>
        </Card>
      ) : (
        <Card title={day.schedule.label} icon={Skull}>
          <p className="text-bone">{day.schedule.cardio.text}.</p>
          <p className="mt-2 text-sm text-ash">{COPY.restDay}</p>
        </Card>
      )}

      {day.isSunday && day.status !== "pre_start" && (
        <Link href="/checkin" className="slab-blood flex min-h-16 items-center justify-between p-4">
          <span>
            <span className="ink-sm block text-[26px] text-bone">{COPY.checkin.title}</span>
            <span className="text-sm text-ash">Sunday check-in. Tape, photos, next week&apos;s portions.</span>
          </span>
        </Link>
      )}

      {data.dbStatus === "ok" && (
        <MealPlanner
          date={date}
          initialMeals={data.meals}
          adjusted={day.meals}
          level={data.level.level}
          dayType={dayType}
          workout={
            dayType === "training"
              ? {
                  startedAt: data.workoutTimes?.startedAt ?? null,
                  endedAt: data.workoutTimes?.endedAt ?? null,
                  plannedTime: day.schedule.timing === "morning" ? "10:00" : data.settings.weekday_gym_time,
                  minutes: (sessionTemplates[(plan?.templateKey ?? q?.serve)!]?.minutes ?? 60) + (day.schedule.cardio.minutes ?? 0),
                }
              : null
          }
          bedtime={data.settings.lights_out}
          proteinTarget={data.settings.protein_target_g}
          pancakeStock={data.settings.pancake_stock}
          header={
            <div className="flex flex-col items-end">
              <Badge tone={data.level.level === 0 ? "default" : "blood"}>{levelDef.name}</Badge>
            </div>
          }
        />
      )}
      {data.dbStatus === "ok" && (
        <div className="-mt-3 px-1">
          <p className="text-sm text-ash">{data.level.dietBreak ? "Diet break week: Level +1 plus extra starch." : levelDef.summary}</p>
          {data.level.reason && (
            <Why label="Why this level">
              <p>{data.level.reason}</p>
            </Why>
          )}
        </div>
      )}

      {data.dbStatus === "ok" && cardioRec && (
        <CardioCard date={date} rec={cardioRec} initial={data.cardio} />
      )}

      {data.dbStatus === "ok" && (
        <DayPanel
          date={date}
          initial={dayState}
          dayOfWeek={day.isSunday ? "sun" : day.isFriday ? "fri" : day.isSaturday ? "sat" : "other"}
          stepTarget={data.settings.step_target}
          refreshOnRecovery={!data.existing}
        />
      )}

      {data.dbStatus === "ok" && (
        <RecoveryChecks
          date={date}
          title={day.recovery.title}
          steps={day.recovery.steps}
          liftDay={day.schedule.kind === "lift"}
          workoutEndedAt={data.workoutTimes?.endedAt ?? null}
          reduce={data.recovery.reduce}
          initial={{
            saunaDone: log?.saunaDone ?? false,
            saunaMin: log?.saunaMin ?? null,
            plungeDone: log?.plungeDone ?? false,
            plungeMin: log?.plungeMin ?? null,
          }}
        />
      )}

      {data.dbStatus === "ok" && hasBaseline && !day.isSunday && (
        <Link href="/tape" className="flex min-h-12 items-center justify-between border-2 border-edge bg-slab-2 px-4 text-bone">
          <span className="head text-lg">Log waist</span>
          <span className="text-sm text-ash">Optional, any day</span>
        </Link>
      )}

      <Rule kind="slash" />

      <Card title="Bedtime" icon={Bed}>
        <p className="head text-[30px] leading-tight text-bone">{COPY.lightsOut(lightsOut)}</p>
        <p className="mt-2 text-sm text-ash">
          Caffeine cutoff was <span className="num text-bone">{formatClock(day.targets.caffeineCutoff)}</span>.
        </p>
      </Card>
    </Screen>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
