import { Bed, Camera, CheckCheck, Dumbbell, HeartPulse, Skull, Timer, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Alert, Badge, Card, PageHeader, Rule, Screen, Why } from "@/components/ui";
import { resolveSession } from "@/engine/queue";
import { resolvePlanDay } from "@/engine/today";
import { COPY } from "@/lib/copy";
import { formatLevel, formatPrescription, formatRest } from "@/lib/format";
import { formatClock, formatShort, isIsoDate, planDate } from "@/lib/time";
import { baseline, exercises, portionLevels, sessionTemplates } from "@/plan";
import { getTodayData } from "@/server/today";
import { BeginButton } from "./_today/BeginButton";
import { DayPanel, type DayState } from "./_today/DayPanel";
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

      {hasBaseline && <WeighIn date={date} current={data.weighIn} last={data.lastWeighIn?.weightLb ?? null} />}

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
          <Link
            href={`/workout/${data.existing.id}`}
            className="slam head mt-3 flex min-h-16 w-full items-center justify-center border-2 border-blood bg-blood text-[24px] text-bone shadow-[4px_4px_0_#000]"
          >
            {data.existing.status === "planned" ? "Resume" : "Review"}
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
        <DayPanel
          date={date}
          initial={dayState}
          meals={day.meals}
          dayOfWeek={day.isSunday ? "sun" : day.isFriday ? "fri" : day.isSaturday ? "sat" : "other"}
          stepTarget={data.settings.step_target}
          refreshOnRecovery={!data.existing}
          levelSummary={data.level.dietBreak ? "Diet break week: Level +1 plus extra starch." : levelDef.summary}
          levelBadge={<Badge tone={data.level.level === 0 ? "default" : "blood"}>{levelDef.name}</Badge>}
          why={
            data.level.reason ? (
              <Why label="Why this level">
                <p>{data.level.reason}</p>
              </Why>
            ) : null
          }
        />
      )}

      {/* Recovery protocol */}
      <Card title={day.recovery.title} icon={HeartPulse}>
        <ul className="space-y-1 text-bone">
          {day.recovery.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
          {data.recovery.reduce && <li className="border-l-4 border-blood pl-3">Reduced day: skip the cold plunge.</li>}
        </ul>
        <Link
          href="/timer"
          className="slam head mt-3 flex min-h-14 items-center justify-center gap-2 border-2 border-edge bg-slab-2 text-xl text-bone"
        >
          <Timer size={22} strokeWidth={2.5} aria-hidden /> Timer
        </Link>
        {log?.saunaMin || log?.plungeMin ? (
          <p className="num mt-2 text-sm text-ash">
            Logged: sauna {log?.saunaMin ?? 0} min, plunge {log?.plungeMin ?? 0} min
            {log?.contrastRounds ? `, ${log.contrastRounds} rounds` : ""}
          </p>
        ) : null}
      </Card>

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
