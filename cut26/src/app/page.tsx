import { Badge, Card, CheckRow, Screen, Why } from "@/components/ui";
import { resolvePlanDay } from "@/engine/today";
import { getTodayData } from "@/lib/data";
import { formatClock, formatShort, isIsoDate, planDate } from "@/lib/time";
import { formatLevel, formatPrescription, formatProtein, formatRest } from "@/lib/format";
import { removedAtLevel } from "@/engine/portions";
import {
  baseline,
  deloadRules,
  exercises,
  portionLevels,
  sundayPrep,
  supplements,
  unlimitedFoods,
  water,
  weekendRules,
} from "@/plan";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { date: dateParam } = await searchParams;
  // ?date=YYYY-MM-DD previews any plan day.
  const date = typeof dateParam === "string" && isIsoDate(dateParam) ? dateParam : planDate(new Date());
  const previewing = date !== planDate(new Date());

  const data = await getTodayData(date);
  const day = resolvePlanDay(date, data.level, {
    startDate: data.settings.start_date,
    phase1EndDate: data.settings.phase1_end_date,
  });
  const log = data.dayLog;
  const meals = (log?.mealsJson ?? {}) as Record<string, { done?: boolean } | undefined>;
  const supps = log?.supplementsJson ?? {};
  const stanleys = log?.waterStanleys ?? 0;
  const levelDef = portionLevels.find((l) => l.level === data.level)!;
  const gymTime =
    day.schedule.timing === "morning" ? "Morning" : formatClock(data.settings.weekday_gym_time);

  return (
    <Screen active="/">
      {/* Header */}
      <header className="pt-2">
        <p className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          {formatShort(date)}
          {previewing && " (preview)"}
        </p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">
          {day.status === "pre_start"
            ? day.daysUntilStart === 1
              ? "Starts tomorrow"
              : `Starts in ${day.daysUntilStart} days`
            : day.status === "phase2"
              ? "Phase 2"
              : `Week ${day.week} of ${day.totalWeeks}`}
        </h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {day.status === "phase1" && <Badge>Phase 1: cut</Badge>}
          {day.isDeload && <Badge tone="warn">Deload week</Badge>}
          <Badge tone={data.level === 0 ? "default" : "accent"}>{formatLevel(data.level)}</Badge>
        </div>
      </header>

      {data.dbStatus !== "ok" && (
        <Card tone="warn">
          <p className="text-sm text-amber-200">
            {data.dbStatus === "not_configured"
              ? "No database connected. Showing the plan with default settings."
              : "Couldn't reach the database. Showing the plan with default settings."}
          </p>
        </Card>
      )}

      {/* Weigh-in */}
      {!data.weighIn ? (
        <Card title="Weigh in" tone="accent">
          {data.settings.start_weight_lb == null ? (
            <p className="text-zinc-300">
              First launch: log your baseline. Morning, fasted, after the bathroom. Expect about{" "}
              {baseline.expectedStartWeightLb[0]} to {baseline.expectedStartWeightLb[1]}. Waist at
              the belly button, relaxed.
            </p>
          ) : (
            <p className="text-zinc-300">Morning, fasted, after the bathroom.</p>
          )}
          {data.lastWeighIn && (
            <p className="mt-2 text-sm text-zinc-500">
              Last: {data.lastWeighIn.weightLb} lb on {formatShort(data.lastWeighIn.date)}
            </p>
          )}
        </Card>
      ) : (
        <Card title="Weigh in" right={<Badge tone="accent">Done</Badge>}>
          <p className="text-3xl font-black">{data.weighIn.weightLb} lb</p>
        </Card>
      )}

      {/* Workout */}
      {day.session ? (
        <Card
          title={`${day.session.name}: ${day.session.focus}`}
          right={<span className="text-sm text-zinc-400">~{day.session.minutes} min</span>}
          tone="accent"
        >
          <p className="text-sm text-zinc-400">
            {gymTime}. Every set at 1 to 2 reps in reserve
            {day.isDeload ? `. ${deloadRules.text}` : "."}
          </p>
          <ol className="mt-3 divide-y divide-zinc-800">
            {day.session.exercises.map((p, i) => {
              const ex = exercises[p.exerciseKey];
              return (
                <li key={`${p.exerciseKey}-${i}`} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span>
                    {ex.name}
                    {p.superset && <span className="ml-2 text-xs text-lime-400">superset</span>}
                  </span>
                  <span className="shrink-0 font-mono text-sm text-zinc-400">
                    {formatPrescription(p, ex)} · {formatRest(p.restSec)}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-zinc-300">Then: {day.schedule.cardio.text}</p>
          <button
            type="button"
            disabled
            className="mt-4 h-14 w-full rounded-2xl bg-lime-400 text-lg font-bold text-black opacity-40"
          >
            Start workout (Phase 2)
          </button>
        </Card>
      ) : (
        <Card title={day.schedule.label}>
          <p className="text-zinc-300">{day.schedule.cardio.text}.</p>
          {day.isFriday && <p className="mt-2 text-sm text-zinc-400">No lifting. Rest up for the gig.</p>}
        </Card>
      )}

      {/* Meals */}
      <Card title="Meals" right={<Badge tone={data.level === 0 ? "default" : "accent"}>{levelDef.name}</Badge>}>
        <p className="text-sm text-zinc-400">{levelDef.summary}</p>
        {data.levelReason && (
          <Why label="Why this level">
            <p>{data.levelReason}</p>
          </Why>
        )}
        {removedAtLevel(data.level).map((r) => (
          <p key={r} className="mt-1 text-sm text-amber-300">
            {r}
          </p>
        ))}
        <ul className="mt-3 divide-y divide-zinc-800">
          {day.meals.map((slot) => {
            const [first, ...rest] = slot.options;
            return (
              <li key={slot.key} className="py-2">
                <CheckRow done={Boolean(meals[slot.key]?.done)}>
                  <span className="font-semibold">{slot.name}</span>{" "}
                  <span className="text-sm text-zinc-500">{slot.time}</span>
                </CheckRow>
                <div className="ml-10 text-sm text-zinc-300">
                  <p className="font-medium text-zinc-100">
                    {first.name}
                    {first.proteinG ? <span className="text-zinc-500"> · {formatProtein(first.proteinG)}</span> : null}
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-zinc-400">
                    {first.portions.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                    {first.starchChoices && (
                      <li>
                        One of: {first.starchChoices.join(", or ")}
                      </li>
                    )}
                  </ul>
                  {slot.adjustment && <p className="mt-1 text-amber-300">{slot.adjustment}</p>}
                  {slot.addOn && (
                    <p className="mt-1 text-lime-300">+ {slot.addOn.portions.join(" + ")}</p>
                  )}
                  {(rest.length > 0 || slot.optionsNote) && (
                    <Why label={`Other options (${rest.length})`}>
                      {slot.optionsNote && <p className="mb-2">{slot.optionsNote}</p>}
                      {rest.map((o) => (
                        <div key={o.key} className="mb-2">
                          <p className="font-medium text-zinc-100">
                            {o.name}
                            <span className="text-zinc-500"> · {formatProtein(o.proteinG)}</span>
                          </p>
                          <p className="text-zinc-400">{o.portions.join(", ")}</p>
                          <p className="text-zinc-500">{o.note}</p>
                        </div>
                      ))}
                    </Why>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          Unlimited: {unlimitedFoods.join(", ")}.
        </p>
        <p className="mt-1 text-xs text-zinc-600">
          Reference only, never logged: ~{baseline.referenceIntake.kcal} kcal, {baseline.referenceIntake.proteinG[0]} to{" "}
          {baseline.referenceIntake.proteinG[1]} g protein at Level 0.
        </p>
      </Card>

      {/* Day-specific rules */}
      {day.isFriday && (
        <Card title="DJ night">
          <p className="text-zinc-300">{weekendRules.djNight.rule}</p>
          <p className="mt-3 font-semibold">{weekendRules.postGig.title}</p>
          <p className="text-zinc-300">{weekendRules.postGig.firstChoice}</p>
          <p className="mt-2 text-sm text-zinc-400">Drive-thru damage control:</p>
          <ul className="text-sm text-zinc-300">
            {weekendRules.postGig.damageControl.map((d) => (
              <li key={d.place}>
                <span className="font-semibold">{d.place}:</span> {d.order}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {day.isSaturday && (
        <Card title={weekendRules.restaurant.title}>
          <p className="text-zinc-300">{weekendRules.restaurant.rule}</p>
        </Card>
      )}
      {day.isSunday && (
        <Card title="Sunday prep" right={<span className="text-sm text-zinc-400">{sundayPrep.minutes[0]} to {sundayPrep.minutes[1]} min</span>}>
          {sundayPrep.items.map((it) => (
            <CheckRow key={it.key} done={false}>
              <span className="text-sm">{it.text}</span>
            </CheckRow>
          ))}
        </Card>
      )}

      {/* Water */}
      <Card title="Water" right={<span className="text-sm text-zinc-400">{stanleys}/{water.stanleysBefore6pm} Stanleys</span>}>
        <div className="flex gap-3">
          {Array.from({ length: Math.max(water.stanleysBefore6pm, stanleys) }, (_, i) => (
            <div
              key={i}
              className={`flex h-16 flex-1 items-center justify-center rounded-2xl border-2 font-bold ${
                i < stanleys ? "border-sky-400 bg-sky-400/20 text-sky-300" : "border-zinc-700 text-zinc-500"
              }`}
            >
              {i < water.stanleysBefore6pm ? `${water.stanleyOz} oz` : "+1"}
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm text-zinc-400">{water.text}</p>
      </Card>

      {/* Supplements */}
      <Card title="Supplements">
        {supplements.map((s) => (
          <CheckRow key={s.key} done={Boolean(supps[s.key])}>
            {s.name}
          </CheckRow>
        ))}
      </Card>

      {/* Steps */}
      <Card title="Steps" right={<span className="text-sm text-zinc-400">Target {data.settings.step_target.toLocaleString()}</span>}>
        <p className="text-2xl font-black">
          {log?.steps != null ? log.steps.toLocaleString() : <span className="text-zinc-500">Not logged</span>}
        </p>
        <p className="mt-1 text-sm text-zinc-500">Optional. Copy it from the Health app or skip.</p>
      </Card>

      {/* Recovery */}
      <Card title={day.recovery.title}>
        <ul className="space-y-1 text-zinc-300">
          {day.recovery.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>

      {/* Bedtime */}
      <Card title="Bedtime">
        <p className="text-2xl font-black">Lights out {formatClock(data.settings.lights_out)}</p>
        <p className="mt-1 text-sm text-zinc-400">Caffeine cutoff was {formatClock(day.targets.caffeineCutoff)}.</p>
      </Card>
    </Screen>
  );
}
