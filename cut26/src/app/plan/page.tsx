import { CalendarDays, ChefHat, Dumbbell, Flame, Layers, ListChecks, Swords, Trophy, Utensils } from "lucide-react";
import { Badge, Card, PageHeader, Rule, Screen, Why } from "@/components/ui";
import { COPY } from "@/lib/copy";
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
  recipes,
  sauna,
  sessionQueue,
  sessionTemplates,
  sundayPrep,
  unlimitedFoods,
  weekendRules,
  weeklySchedule,
} from "@/plan";

export const metadata = { title: "Plan | Iron Penance" };

const DAY_NAMES = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export default function PlanPage() {
  return (
    <Screen active="/plan">
      <PageHeader title={COPY.plan.title} sub={COPY.plan.sub} />

      <Card title="Week" icon={CalendarDays} tone="blood">
        <ul className="divide-y-2 divide-edge text-sm">
          {Object.values(weeklySchedule).map((d) => (
            <li key={d.day} className="grid grid-cols-[3rem_1fr] gap-2 py-2">
              <span className="head text-lg text-bone">{DAY_NAMES[d.day]}</span>
              <span>
                <span className="font-semibold text-bone">{d.label}</span>
                <span className="block text-ash">{d.cardio.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ash">
          Weekday gym {formatClock(dailyTargets.weekdayGymTime)}. Lights out{" "}
          {formatClock(dailyTargets.lightsOut)}. {dailyTargets.steps.toLocaleString()} steps.
        </p>
        <p className="mt-1 text-sm text-ash">
          Deload weeks {deloadWeeks.join(" and ")}. {deloadRules.text}
        </p>
      </Card>

      {sessionQueue.map((key) => {
        const s = sessionTemplates[key];
        return (
          <Card
            key={key}
            title={s.name}
            icon={Dumbbell}
            right={<span className="num text-sm text-ash">~{s.minutes} min</span>}
          >
            <p className="head -mt-1 mb-2 text-lg text-ash">{s.focus}</p>
            <ol className="divide-y-2 divide-edge border-t-2 border-edge">
              {s.exercises.map((p, i) => {
                const ex = exercises[p.exerciseKey];
                return (
                  <li key={`${p.exerciseKey}-${i}`} className="py-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-bone">
                        {ex.name}
                        {p.superset && <span className="head ml-2 text-xs text-ash">superset</span>}
                      </span>
                      <span className="num shrink-0 text-sm text-ash">
                        {formatPrescription(p, ex)} · {formatRest(p.restSec)}
                      </span>
                    </div>
                    <p className="text-sm text-ash">{ex.cue}</p>
                    <Why label="Muscles and swaps">
                      <p>
                        Primary: {ex.primary.join(", ").replaceAll("_", " ")}
                        {ex.secondary.length > 0 && `. Secondary: ${ex.secondary.join(", ").replaceAll("_", " ")}`}.
                      </p>
                      <ul className="mt-1">
                        {ex.swaps.map((sw) => (
                          <li key={sw.key}>
                            {sw.name}
                            {sw.sameMovement && <span className="text-ash"> (same history)</span>}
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

      <Card title="Bench milestones" icon={Trophy}>
        <ul className="text-sm">
          {benchMilestones.map((m) => (
            <li key={m.label} className="flex justify-between py-1">
              <span className="text-ash">{m.label}</span>
              <span className="num text-bone">
                {Array.isArray(m.weightLb) ? `${m.weightLb[0]} to ${m.weightLb[1]}` : m.weightLb} x {m.reps}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Rule kind="barbed" />

      <Card title="Meal library" icon={Utensils}>
        {mealSlots.map((slot) => (
          <div key={slot.key} className="border-b-2 border-edge py-3 last:border-0">
            <p className="head text-lg">
              {slot.name} <span className="num text-sm text-ash">{slot.time}</span>
            </p>
            {slot.options
              .filter((o, i, arr) => arr.findIndex((x) => x.key === o.key) === i)
              .filter((o) => slot.key !== "meal2" || !["eggs_on_daves", "protein_cereal", "protein_pancakes"].includes(o.key))
              .map((o) => (
                <div key={o.key} className="mt-2 text-sm">
                  <p className="font-semibold text-bone">
                    {o.name}
                    {o.proteinG ? <span className="num text-ash"> · {formatProtein(o.proteinG)}</span> : null}
                  </p>
                  <p className="text-ash">
                    {o.portions.join(", ")}
                    {o.starchChoices && `. Plus ONE: ${o.starchChoices.join(", or ")}`}
                  </p>
                  <p className="text-ash">{o.note}</p>
                  {o.addOn && <p className="text-ash">Optional: {o.addOn.label} (+{o.addOn.proteinG} g).</p>}
                </div>
              ))}
            {slot.optionsNote && <p className="mt-2 text-sm text-ash">{slot.optionsNote}</p>}
          </div>
        ))}
        <p className="mt-2 text-sm text-ash">Unlimited: {unlimitedFoods.join(", ")}.</p>
      </Card>

      <Card title="Portion levels" icon={Layers}>
        <ul className="text-sm">
          {portionLevels.map((l) => (
            <li key={l.level} className="flex items-center gap-2 py-1.5">
              <Badge tone={l.level === 0 ? "default" : "blood"}>{l.name}</Badge>{" "}
              <span className="text-bone">{l.summary}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Sunday prep" icon={ListChecks} right={<span className="num text-sm text-ash">{sundayPrep.minutes[0]} to {sundayPrep.minutes[1]} min</span>}>
        <ul className="list-[square] marker:text-blood space-y-1 pl-5 text-sm text-bone">
          {sundayPrep.items.map((i) => (
            <li key={i.key}>
              {i.text}
              {i.optional && <span className="text-ash"> (optional)</span>}
            </li>
          ))}
        </ul>
      </Card>

      {recipes.map((r) => (
        <Card key={r.key} title={r.name} icon={ChefHat}>
          <p className="text-sm text-bone">{r.yield}</p>
          <p className="num text-sm text-ash">{r.perServing}</p>
          <p className="head mt-3 text-lg text-ash">Ingredients</p>
          <ul className="list-[square] space-y-1 pl-5 text-sm text-bone marker:text-blood">
            {r.ingredients.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          <p className="head mt-3 text-lg text-ash">Steps</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-bone marker:text-ash">
            {r.steps.map((st) => (
              <li key={st}>{st}</li>
            ))}
          </ol>
        </Card>
      ))}

      <Card title="Weekend rules" icon={Swords}>
        <div className="space-y-3 text-sm text-bone">
          <p><span className="font-bold text-bone">{weekendRules.restaurant.title}.</span> {weekendRules.restaurant.rule}</p>
          <p><span className="font-bold text-bone">{weekendRules.djNight.title}.</span> {weekendRules.djNight.rule}</p>
          <p>
            <span className="font-bold text-bone">{weekendRules.postGig.title}.</span> {weekendRules.postGig.firstChoice}{" "}
            Drive-thru: {weekendRules.postGig.damageControl.map((d) => `${d.place}: ${d.order}`).join(". ")}.
          </p>
          <p><span className="font-bold text-bone">{weekendRules.holiday.title}.</span> {weekendRules.holiday.rule}</p>
        </div>
      </Card>

      <Rule kind="slash" />

      <Card title="Sauna and cold plunge" icon={Flame}>
        <div className="space-y-2 text-sm text-bone">
          <p>{sauna.text} Usually {sauna.tempF[0]} to {sauna.tempF[1]} F.</p>
          <p>Contrast (Wed): {contrastProtocol.text}</p>
          <p>No cold plunge within 6 hours after lifting. Plunge goes on Wed, Fri, and later on Sunday.</p>
        </div>
      </Card>
    </Screen>
  );
}
