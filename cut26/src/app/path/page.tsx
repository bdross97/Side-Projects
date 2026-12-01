import { Badge, PageHeader, Screen } from "@/components/ui";
import type { MilestoneView } from "@/engine/milestones";
import { COPY } from "@/lib/copy";
import { formatShort, planWeek } from "@/lib/time";
import { getMilestones } from "@/server/progress";

export const metadata = { title: "The Path | Iron Penance" };

const STATUS: Record<MilestoneView["status"], { label: string; tone: "default" | "blood" | "acid" }> = {
  upcoming: { label: "Upcoming", tone: "default" },
  hit: { label: "Hit", tone: "acid" },
  missed: { label: "Missed", tone: "blood" },
  open: { label: "Check it", tone: "default" },
};

export default async function PathPage() {
  const { views, startDate, today, hasBaseline } = await getMilestones();
  const phase1 = views.filter((v) => v.week !== "phase2");
  const phase2 = views.filter((v) => v.week === "phase2");
  const nowWeek = Math.min(14, Math.max(0, planWeek(today, startDate)));

  return (
    <Screen active="/path">
      <PageHeader title={COPY.milestones.title} sub={COPY.milestones.sub} />

      {!hasBaseline && (
        <p className="border-l-4 border-blood pl-3 text-bone">Log your Day 1 baseline and every goal fills in with real numbers.</p>
      )}

      {/* Horizontal 13-week timeline */}
      <section className="slab p-4" aria-label="13-week timeline">
        <div className="overflow-x-auto pb-2">
          <ol className="relative flex min-w-[640px] items-end gap-0">
            {Array.from({ length: 13 }, (_, i) => {
              const w = i + 1;
              const ms = phase1.filter((v) => v.week === w);
              const deload = w === 7 || w === 13;
              const past = w < nowWeek;
              const current = w === nowWeek;
              return (
                <li key={w} className="flex flex-1 flex-col items-center">
                  <div className="flex h-10 items-end gap-0.5">
                    {ms.map((m) => (
                      <span
                        key={m.key}
                        title={m.title}
                        className={`block h-6 w-3 rotate-12 border-2 ${
                          m.status === "hit" ? "border-acid bg-acid" : m.status === "missed" ? "border-blood bg-blood" : "border-bone"
                        }`}
                      />
                    ))}
                  </div>
                  <div className={`mt-1 h-3 w-full ${current ? "bg-blood" : past ? "bg-bone" : "bg-edge"} ${deload ? "opacity-60" : ""}`} />
                  <span className={`num mt-1 text-xs ${current ? "text-bone" : "text-ash"}`}>{w}</span>
                  {deload && <span className="head text-[10px] text-ash">DL</span>}
                </li>
              );
            })}
          </ol>
        </div>
        <p className="mt-2 text-xs text-ash">
          Red bar is this week. DL = deload. Slashes are milestones: green hit, red missed, outline upcoming.
        </p>
      </section>

      <ol className="space-y-4">
        {phase1.map((m) => <MilestoneCard key={m.key} m={m} />)}
      </ol>

      <section className="opacity-55" aria-label="Phase 2">
        <div aria-hidden className="rule-torn mb-4 w-full" />
        <p className="head mb-3 text-lg text-ash">Phase 2: March to May</p>
        <ol className="space-y-4">{phase2.map((m) => <MilestoneCard key={m.key} m={m} />)}</ol>
      </section>
    </Screen>
  );
}

function MilestoneCard({ m }: { m: MilestoneView }) {
  const s = STATUS[m.status];
  return (
    <li className={m.status === "missed" ? "slab-blood p-4" : "slab p-4"}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="head text-sm text-ash">
            {m.week === "phase2" ? "May" : `Week ${m.week}`} · {formatShort(m.date)}
          </p>
          <h2 className="ink-sm mt-1 text-[26px] text-bone">{m.title}</h2>
        </div>
        <Badge tone={s.tone}>{s.label}</Badge>
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {m.checks.map((c, i) => (
          <li key={i} className="flex gap-2">
            <span aria-hidden className={c.pass === true ? "text-acid" : c.pass === false && m.status !== "upcoming" ? "text-blood" : "text-ash"}>
              {c.pass === true ? "✓" : c.pass === false && m.status !== "upcoming" ? "✕" : "·"}
            </span>
            <span className="text-bone">
              {c.goal ?? c.text}
              {c.detail && m.status !== "upcoming" && <span className="num block text-xs text-ash">{c.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
      {m.reason && <p className="mt-3 border-l-4 border-blood pl-3 text-sm text-bone">Why: {m.reason}</p>}
    </li>
  );
}

// Live data on every request.
export const dynamic = "force-dynamic";
