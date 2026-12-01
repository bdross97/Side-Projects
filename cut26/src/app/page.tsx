import {
  Bed,
  Droplet,
  Dumbbell,
  Footprints,
  HeartPulse,
  Pill,
  Scale,
  Skull,
  Utensils,
  Wine,
} from "lucide-react";
import { Alert, Badge, Button, Card, CheckRow, PageHeader, Rule, Screen, Why } from "@/components/ui";
import { removedAtLevel } from "@/engine/portions";
import { resolvePlanDay } from "@/engine/today";
import { COPY } from "@/lib/copy";
import { getTodayData } from "@/lib/data";
import { formatLevel, formatPrescription, formatProtein, formatRest } from "@/lib/format";
import { formatClock, formatShort, isIsoDate, planDate } from "@/lib/time";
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
  const lightsOut = formatClock(data.settings.lights_out).replace(/ [ap]\.m\.$/, "");

  const weekLine =
    day.status === "pre_start"
      ? day.daysUntilStart === 1
        ? "Starts tomorrow"
        : `Starts in ${day.daysUntilStart} days`
      : day.status === "phase2"
        ? "Phase 2"
        : `Week ${day.week} of ${day.totalWeeks}`;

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
          <Badge tone={data.level === 0 ? "default" : "blood"}>{formatLevel(data.level)}</Badge>
        </div>
      </div>

      {data.dbStatus !== "ok" && (
        <Alert>{data.dbStatus === "not_configured" ? COPY.noDb : COPY.dbError}</Alert>
      )}

      {/* Weigh-in */}
      {!data.weighIn ? (
        <Card title={COPY.weighIn} icon={Scale} tone="blood">
          {data.settings.start_weight_lb == null ? (
            <p className="text-bone">
              First launch: log your baseline. Morning, fasted, after the bathroom. Expect about{" "}
              <span className="num">{baseline.expectedStartWeightLb[0]}</span> to{" "}
              <span className="num">{baseline.expectedStartWeightLb[1]}</span>
              . Waist at the belly button, relaxed.
            </p>
          ) : (
            <p className="text-bone">Morning, fasted, after the bathroom.</p>
          )}
          {data.lastWeighIn && (
            <p className="mt-2 text-sm text-ash">
              Last: <span className="num text-bone">{data.lastWeighIn.weightLb}</span> lb on{" "}
              {formatShort(data.lastWeighIn.date)}
            </p>
          )}
        </Card>
      ) : (
        <Card title={COPY.weighIn} icon={Scale} right={<Badge tone="acid">Done</Badge>}>
          <p className="num text-[44px] leading-none text-bone">
            {data.weighIn.weightLb}
            <span className="ml-1 text-xl text-ash">lb</span>
          </p>
        </Card>
      )}

      {/* Workout */}
      {day.session ? (
        <Card
          title={day.session.name}
          icon={Dumbbell}
          tone="blood"
          right={<span className="num text-sm text-ash">~{day.session.minutes} min</span>}
        >
          <p className="head text-lg text-bone">{day.session.focus}</p>
          <p className="mt-1 text-sm text-ash">
            Gym: {gymTime}
            {gymTime.endsWith(".") ? " " : ". "}
            {day.isDeload ? deloadRules.text : "Every set at 1 to 2 reps in reserve."}
          </p>
          <ol className="mt-3 divide-y-2 divide-edge border-y-2 border-edge">
            {day.session.exercises.map((p, i) => {
              const ex = exercises[p.exerciseKey];
              return (
                <li key={`${p.exerciseKey}-${i}`} className="flex items-baseline justify-between gap-3 py-2.5">
                  <span className="text-bone">
                    {ex.name}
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
          <div className="mt-4">
            <Button disabled>{COPY.workoutStart}</Button>
            <p className="mt-2 text-center text-xs text-ash">Workout mode ships in Phase 2.</p>
          </div>
        </Card>
      ) : (
        <Card title={day.schedule.label} icon={Skull}>
          <p className="text-bone">{day.schedule.cardio.text}.</p>
          <p className="mt-2 text-sm text-ash">{COPY.restDay}</p>
        </Card>
      )}

      <Rule kind="barbed" />

      {/* Meals */}
      <Card
        title="Meals"
        icon={Utensils}
        right={<Badge tone={data.level === 0 ? "default" : "blood"}>{levelDef.name}</Badge>}
      >
        <p className="text-sm text-ash">{levelDef.summary}</p>
        {data.levelReason && (
          <Why label="Why this level">
            <p>{data.levelReason}</p>
          </Why>
        )}
        {removedAtLevel(data.level).map((r) => (
          <div key={r} className="mt-2">
            <Alert>{r}</Alert>
          </div>
        ))}
        <ul className="mt-3 divide-y-2 divide-edge">
          {day.meals.map((slot) => {
            const [first, ...rest] = slot.options;
            return (
              <li key={slot.key} className="py-2">
                <CheckRow done={Boolean(meals[slot.key]?.done)}>
                  <span className="head text-lg">{slot.name}</span>{" "}
                  <span className="num text-sm font-bold text-ash">{slot.time}</span>
                </CheckRow>
                <div className="ml-11 text-sm">
                  <p className="font-semibold text-bone">
                    {first.name}
                    {first.proteinG ? (
                      <span className="num font-bold text-ash"> · {formatProtein(first.proteinG)}</span>
                    ) : null}
                  </p>
                  <ul className="mt-1 list-[square] pl-5 text-ash marker:text-blood">
                    {first.portions.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                    {first.starchChoices && <li>One of: {first.starchChoices.join(", or ")}</li>}
                  </ul>
                  {slot.adjustment && (
                    <div className="mt-2">
                      <Alert>{slot.adjustment}</Alert>
                    </div>
                  )}
                  {slot.addOn && <p className="mt-1 text-bone">+ {slot.addOn.portions.join(" + ")}</p>}
                  {(rest.length > 0 || slot.optionsNote) && (
                    <Why label={`Other options (${rest.length})`}>
                      {slot.optionsNote && <p className="mb-2 text-ash">{slot.optionsNote}</p>}
                      {rest.map((o) => (
                        <div key={o.key} className="mb-2">
                          <p className="font-semibold">
                            {o.name}
                            <span className="num text-ash"> · {formatProtein(o.proteinG)}</span>
                          </p>
                          <p className="text-ash">{o.portions.join(", ")}</p>
                          <p className="text-ash">{o.note}</p>
                        </div>
                      ))}
                    </Why>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-ash">Unlimited: {unlimitedFoods.join(", ")}.</p>
        <p className="mt-1 text-xs text-ash">
          Reference only, never logged: ~<span className="num">{baseline.referenceIntake.kcal}</span> kcal,{" "}
          <span className="num">{baseline.referenceIntake.proteinG[0]}</span> to{" "}
          <span className="num">{baseline.referenceIntake.proteinG[1]}</span>{" "}
          g protein at Level 0.
        </p>
      </Card>

      {/* Day-specific rules */}
      {day.isFriday && (
        <Card title="DJ night" icon={Wine}>
          <p className="text-bone">{weekendRules.djNight.rule}</p>
          <p className="head mt-4 text-lg">{weekendRules.postGig.title}</p>
          <p className="text-bone">{weekendRules.postGig.firstChoice}</p>
          <p className="mt-2 text-sm text-ash">Drive-thru damage control:</p>
          <ul className="text-sm text-bone">
            {weekendRules.postGig.damageControl.map((d) => (
              <li key={d.place}>
                <span className="font-bold">{d.place}:</span> {d.order}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {day.isSaturday && (
        <Card title={weekendRules.restaurant.title} icon={Utensils}>
          <p className="text-bone">{weekendRules.restaurant.rule}</p>
        </Card>
      )}
      {day.isSunday && (
        <Card
          title="Sunday prep"
          right={
            <span className="num text-sm text-ash">
              {sundayPrep.minutes[0]} to {sundayPrep.minutes[1]} min
            </span>
          }
        >
          {sundayPrep.items.map((it) => (
            <CheckRow key={it.key} done={false}>
              <span className="text-sm">{it.text}</span>
            </CheckRow>
          ))}
        </Card>
      )}

      {/* Water */}
      <Card
        title="Water"
        icon={Droplet}
        right={
          <span className="num text-lg text-bone">
            {stanleys}/{water.stanleysBefore6pm}
          </span>
        }
      >
        <div className="flex gap-3">
          {Array.from({ length: Math.max(water.stanleysBefore6pm, stanleys) }, (_, i) => (
            <div
              key={i}
              className={`num flex h-16 flex-1 items-center justify-center border-2 text-lg ${
                i < stanleys ? "border-acid bg-acid text-void" : "border-edge bg-slab-2 text-ash"
              }`}
            >
              {i < water.stanleysBefore6pm ? `${water.stanleyOz} oz` : "+1"}
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm text-ash">{water.text}</p>
      </Card>

      {/* Supplements */}
      <Card title="Supplements" icon={Pill}>
        {supplements.map((s) => (
          <CheckRow key={s.key} done={Boolean(supps[s.key])}>
            {s.name}
          </CheckRow>
        ))}
      </Card>

      {/* Steps */}
      <Card
        title="Steps"
        icon={Footprints}
        right={<span className="num text-sm text-ash">/ {data.settings.step_target.toLocaleString()}</span>}
      >
        <p className="num text-[40px] leading-none text-bone">
          {log?.steps != null ? log.steps.toLocaleString() : <span className="text-ash">--</span>}
        </p>
        <p className="mt-2 text-sm text-ash">Optional. Copy it from the Health app or skip.</p>
      </Card>

      {/* Recovery */}
      <Card title={day.recovery.title} icon={HeartPulse}>
        <ul className="space-y-1 text-bone">
          {day.recovery.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>

      <Rule kind="slash" />

      {/* Bedtime */}
      <Card title="Bedtime" icon={Bed}>
        <p className="head text-[30px] leading-tight text-bone">{COPY.lightsOut(lightsOut)}</p>
        <p className="mt-2 text-sm text-ash">
          Caffeine cutoff was <span className="num text-bone">{formatClock(day.targets.caffeineCutoff)}</span>.
        </p>
      </Card>
    </Screen>
  );
}
