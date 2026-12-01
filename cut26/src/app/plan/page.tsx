import { Badge, Card, Screen, Why } from "@/components/ui";
import { formatPrescription, formatProtein, formatRest } from "@/lib/format";
import { formatClock } from "@/lib/time";
import {
  benchMilestones,
  contrastProtocol,
  dailyTargets,
  deloadRules,
  deloadWeeks,
  exercises,
  mealSlots,
  portionLevels,
  sauna,
  sessionQueue,
  sessionTemplates,
  sundayPrep,
  unlimitedFoods,
  weekendRules,
  weeklySchedule,
} from "@/plan";

export const metadata = { title: "Plan | Cut 26" };

const DAY_NAMES = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export default function PlanPage() {
  return (
    <Screen active="/plan">
      <h1 className="pt-2 text-3xl font-black tracking-tight">Plan</h1>

      <Card title="Week">
        <ul className="divide-y divide-zinc-800 text-sm">
          {Object.values(weeklySchedule).map((d) => (
            <li key={d.day} className="grid grid-cols-[3rem_1fr] gap-2 py-2">
              <span className="font-bold">{DAY_NAMES[d.day]}</span>
              <span>
                <span className="font-semibold">{d.label}</span>
                <span className="block text-zinc-400">{d.cardio.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-zinc-400">
          Weekday gym {formatClock(dailyTargets.weekdayGymTime)}. Lights out{" "}
          {formatClock(dailyTargets.lightsOut)}. {dailyTargets.steps.toLocaleString()} steps.
        </p>
        <p className="mt-1 text-sm text-zinc-400">
          Deload weeks {deloadWeeks.join(" and ")}. {deloadRules.text}
        </p>
      </Card>

      {sessionQueue.map((key) => {
        const s = sessionTemplates[key];
        return (
          <Card
            key={key}
            title={`${s.name}: ${s.focus}`}
            right={<span className="text-sm text-zinc-400">~{s.minutes} min</span>}
          >
            <ol className="divide-y divide-zinc-800">
              {s.exercises.map((p, i) => {
                const ex = exercises[p.exerciseKey];
                return (
                  <li key={`${p.exerciseKey}-${i}`} className="py-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold">
                        {ex.name}
                        {p.superset && <span className="ml-2 text-xs text-lime-400">superset</span>}
                      </span>
                      <span className="shrink-0 font-mono text-sm text-zinc-400">
                        {formatPrescription(p, ex)} · {formatRest(p.restSec)}
                      </span>
                    </div>
                    <p className="text-sm text-zinc-400">{ex.cue}</p>
                    <Why label="Muscles and swaps">
                      <p>
                        Primary: {ex.primary.join(", ").replaceAll("_", " ")}
                        {ex.secondary.length > 0 && `. Secondary: ${ex.secondary.join(", ").replaceAll("_", " ")}`}.
                      </p>
                      <ul className="mt-1">
                        {ex.swaps.map((sw) => (
                          <li key={sw.key}>
                            {sw.name}
                            {sw.sameMovement && <span className="text-lime-400"> (same history)</span>}
                          </li>
                        ))}
                      </ul>
                    </Why>
                  </li>
                );
              })}
            </ol>
          </Card>
        );
      })}

      <Card title="Bench milestones">
        <ul className="text-sm">
          {benchMilestones.map((m) => (
            <li key={m.label} className="flex justify-between py-1">
              <span className="text-zinc-400">{m.label}</span>
              <span className="font-mono">
                {Array.isArray(m.weightLb) ? `${m.weightLb[0]} to ${m.weightLb[1]}` : m.weightLb} x {m.reps}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Meal library">
        {mealSlots.map((slot) => (
          <div key={slot.key} className="border-b border-zinc-800 py-3 last:border-0">
            <p className="font-bold">
              {slot.name} <span className="text-sm font-normal text-zinc-500">{slot.time}</span>
            </p>
            {slot.options
              .filter((o, i, arr) => arr.findIndex((x) => x.key === o.key) === i)
              .filter((o) => slot.key !== "meal2" || !["eggs_on_daves", "protein_cereal"].includes(o.key))
              .map((o) => (
                <div key={o.key} className="mt-2 text-sm">
                  <p className="font-medium">
                    {o.name}
                    {o.proteinG ? <span className="text-zinc-500"> · {formatProtein(o.proteinG)}</span> : null}
                  </p>
                  <p className="text-zinc-400">
                    {o.portions.join(", ")}
                    {o.starchChoices && `. Plus ONE: ${o.starchChoices.join(", or ")}`}
                  </p>
                  <p className="text-zinc-500">{o.note}</p>
                </div>
              ))}
            {slot.optionsNote && <p className="mt-2 text-sm text-zinc-500">{slot.optionsNote}</p>}
          </div>
        ))}
        <p className="mt-2 text-sm text-zinc-400">Unlimited: {unlimitedFoods.join(", ")}.</p>
      </Card>

      <Card title="Portion levels">
        <ul className="text-sm">
          {portionLevels.map((l) => (
            <li key={l.level} className="py-1">
              <Badge tone={l.level === 0 ? "default" : "accent"}>{l.name}</Badge>{" "}
              <span className="text-zinc-300">{l.summary}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Sunday prep" right={<span className="text-sm text-zinc-400">{sundayPrep.minutes[0]} to {sundayPrep.minutes[1]} min</span>}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {sundayPrep.items.map((i) => (
            <li key={i.key}>{i.text}</li>
          ))}
        </ul>
      </Card>

      <Card title="Weekend rules">
        <div className="space-y-3 text-sm text-zinc-300">
          <p><span className="font-bold text-zinc-100">{weekendRules.restaurant.title}.</span> {weekendRules.restaurant.rule}</p>
          <p><span className="font-bold text-zinc-100">{weekendRules.djNight.title}.</span> {weekendRules.djNight.rule}</p>
          <p>
            <span className="font-bold text-zinc-100">{weekendRules.postGig.title}.</span> {weekendRules.postGig.firstChoice}{" "}
            Drive-thru: {weekendRules.postGig.damageControl.map((d) => `${d.place}: ${d.order}`).join(". ")}.
          </p>
          <p><span className="font-bold text-zinc-100">{weekendRules.holiday.title}.</span> {weekendRules.holiday.rule}</p>
        </div>
      </Card>

      <Card title="Sauna and cold plunge">
        <div className="space-y-2 text-sm text-zinc-300">
          <p>{sauna.text} Usually {sauna.tempF[0]} to {sauna.tempF[1]} F.</p>
          <p>Contrast (Wed): {contrastProtocol.text}</p>
          <p>No cold plunge within 6 hours after lifting. Plunge goes on Wed, Fri, and later on Sunday.</p>
        </div>
      </Card>
    </Screen>
  );
}
