"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ProgressData } from "@/server/progress";
import { CHART, COLORS } from "@/lib/theme";

const short = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const r1 = (n: number) => Math.round(n * 10) / 10;

const axis = { stroke: COLORS.edge, tick: { fill: COLORS.bone, fontSize: 12, fontFamily: "var(--font-mono)" } };

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="slab p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="head text-[22px] text-bone">{title}</h2>
        {right}
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-ash">{children}</p>;
}

/** Small acid-green cross for milestone targets. */
function Cross(props: { cx?: number; cy?: number }) {
  const { cx = 0, cy = 0 } = props;
  const s = CHART.milestoneMarker.size;
  return (
    <g stroke={COLORS.acid} strokeWidth={CHART.milestoneMarker.strokeWidth} strokeLinecap="square">
      <line x1={cx - s} y1={cy - s} x2={cx + s} y2={cy + s} />
      <line x1={cx - s} y1={cy + s} x2={cx + s} y2={cy - s} />
    </g>
  );
}

function Legend({ items }: { items: { label: string; swatch: React.ReactNode }[] }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-bone">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.swatch}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export function ProgressCharts({ data }: { data: ProgressData }) {
  const weights = data.weight.filter((d) => d.weight != null || d.fed != null);
  const latest = weights.at(-1);
  const latestAvg = [...data.weight].reverse().find((d) => d.avg != null)?.avg ?? null;

  return (
    <>
      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3">
        <div className="slab p-4">
          <p className="head text-sm text-ash">7-day avg</p>
          <p className="num text-[36px] leading-none text-bone">{latestAvg != null ? r1(latestAvg) : "--"}</p>
        </div>
        <div className="slab p-4">
          <p className="head text-sm text-ash">Down from start</p>
          <p className="num text-[36px] leading-none text-bone">
            {latestAvg != null && data.startWeight != null ? r1(data.startWeight - latestAvg) : "--"}
          </p>
        </div>
      </div>

      <Panel title="Weight" right={latest && <span className="num text-sm text-ash">last {latest.weight ?? latest.fed}</span>}>
        {weights.length === 0 ? (
          <Empty>No weigh-ins yet.</Empty>
        ) : (
          <>
            <Legend
              items={[
                { label: "Fasted", swatch: <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART.dailyDot.fill }} /> },
                { label: "Fed", swatch: <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: CHART.dailyDot.fill }} /> },
                { label: "7-day avg", swatch: <span className="h-[3px] w-5" style={{ background: COLORS.blood }} /> },
                { label: "Target 0.5 to 1%/wk", swatch: <span className="h-3 w-5 border border-dashed" style={{ borderColor: COLORS.blood, background: "rgb(193 18 31 / 0.16)" }} /> },
                { label: "Milestone", swatch: <svg width="12" height="12" aria-hidden><Cross cx={6} cy={6} /></svg> },
              ]}
            />
            <div className="h-72" role="img" aria-label="Weight chart: daily weigh-ins, 7-day average, and target band">
              <ResponsiveContainer>
                <ComposedChart data={data.weight} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="date" tickFormatter={short} minTickGap={40} {...axis} />
                  <YAxis domain={["dataMin - 2", "dataMax + 2"]} allowDecimals={false} {...axis} width={48} />
                  <Area dataKey="band" stroke={COLORS.blood} strokeDasharray="5 4" strokeWidth={1} fill={COLORS.blood} fillOpacity={0.16} isAnimationActive={false} connectNulls />
                  <Line dataKey="weight" stroke="none" dot={{ r: 3, fill: CHART.dailyDot.fill, stroke: COLORS.void, strokeWidth: 1 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                  <Line dataKey="fed" stroke="none" dot={{ r: 3.5, fill: COLORS.void, stroke: CHART.dailyDot.fill, strokeWidth: 2 }} activeDot={{ r: 5 }} isAnimationActive={false} />
                  <Line dataKey="avg" stroke={COLORS.blood} strokeWidth={2.5} dot={false} connectNulls isAnimationActive={false} />
                  {data.milestoneMarks.map((m) => (
                    <ReferenceDot key={m.date} x={m.date} y={m.goal} shape={<Cross />} ifOverflow="extendDomain" />
                  ))}
                  <Tooltip
                    {...CHART.tooltip}
                    labelFormatter={(d) => short(String(d))}
                    formatter={(v, name, item) =>
                      name === "band" && Array.isArray(v)
                        ? [`${r1(v[0] as number)} to ${r1(v[1] as number)}`, "Target"]
                        : name === "fed"
                          ? [r1(Number(v)), (item?.payload as { fedNote?: string } | undefined)?.fedNote ?? "Fed"]
                          : [r1(Number(v)), name === "avg" ? "7-day avg" : "Fasted"]
                    }
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <details className="mt-2">
              <summary className="head min-h-12 py-3 text-sm text-bone underline decoration-blood">Show numbers</summary>
              <table className="num w-full text-sm">
                <thead>
                  <tr className="text-left text-ash"><th>Date</th><th>Weight</th><th>Avg</th></tr>
                </thead>
                <tbody>
                  {weights.slice(-21).reverse().map((d) => (
                    <tr key={d.date} className="border-t border-edge text-bone">
                      <td>{short(d.date)}</td>
                      <td>{d.weight ?? `${d.fed} (fed)`}</td>
                      <td>{d.avg != null ? r1(d.avg) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        )}
      </Panel>

      <Panel
        title="Waist"
        right={
          <span className="flex items-center gap-3">
            {data.startWaist != null && <span className="num text-sm text-ash">start {data.startWaist}</span>}
            <Link href="/tape" className="head flex min-h-12 items-center border-2 border-edge bg-slab-2 px-3 text-base text-bone">
              Log tape
            </Link>
          </span>
        }
      >
        {data.waist.length === 0 ? (
          <Empty>No measurements yet.</Empty>
        ) : (
          <div className="h-52" role="img" aria-label="Waist chart">
            <ResponsiveContainer>
              <LineChart data={data.waist} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="date" tickFormatter={short} minTickGap={40} {...axis} />
                <YAxis domain={["dataMin - 1", "dataMax + 1"]} {...axis} width={48} />
                <Line dataKey="waist" stroke={COLORS.blood} strokeWidth={2.5} dot={{ r: 4, fill: COLORS.blood }} connectNulls isAnimationActive={false} />
                <Line dataKey="fedWaist" stroke="none" dot={{ r: 4, fill: COLORS.void, stroke: COLORS.blood, strokeWidth: 2 }} isAnimationActive={false} />
                <Tooltip {...CHART.tooltip} labelFormatter={(d) => short(String(d))} formatter={(v, name) => [`${v} in`, name === "fedWaist" ? "Waist (fed)" : "Waist"]} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel title="Strength (e1RM)">
        <div className="grid grid-cols-1 gap-4">
          {data.e1rm.map((l) => (
            <div key={l.key}>
              <div className="flex items-baseline justify-between">
                <p className="text-sm font-semibold text-bone">{l.name}</p>
                <p className="num text-sm text-bone">{l.points.at(-1)?.e1rm ?? "--"}</p>
              </div>
              {l.points.length < 2 ? (
                <p className="text-xs text-ash">{l.points.length ? "One session logged." : "Not logged yet."}</p>
              ) : (
                <div className="h-24" role="img" aria-label={`${l.name} estimated 1 rep max trend`}>
                  <ResponsiveContainer>
                    <LineChart data={l.points} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
                      <XAxis dataKey="date" hide />
                      <YAxis domain={["dataMin - 5", "dataMax + 5"]} {...axis} width={44} tickCount={3} />
                      <Line dataKey="e1rm" stroke={COLORS.blood} strokeWidth={2.5} dot={{ r: 3, fill: COLORS.blood }} isAnimationActive={false} />
                      <Tooltip {...CHART.tooltip} labelFormatter={(d) => short(String(d))} formatter={(v) => [`${v} lb`, "e1RM"]} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          ))}
        </div>
      </Panel>

      <Heatmap data={data} />
      <PhotoCompare photos={data.photos} />
    </>
  );
}

function shade(v: number | null): string {
  if (v == null) return COLORS.slab2;
  if (v >= 1) return COLORS.bone;
  if (v >= 0.5) return "#7A766F";
  if (v > 0) return "#4A4844";
  return COLORS.blood;
}

function Heatmap({ data }: { data: ProgressData }) {
  const weeks: ProgressData["heat"][] = [];
  // Pad so columns line up Mon..Sun.
  const first = new Date(`${data.startDate}T12:00:00Z`).getUTCDay();
  const pad = (first + 6) % 7;
  const cells: (ProgressData["heat"][number] | null)[] = [...Array(pad).fill(null), ...data.heat];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7) as ProgressData["heat"]);
  const [sel, setSel] = useState<ProgressData["heat"][number] | null>(null);
  const label = (v: number | null, kind: string) =>
    v == null ? `${kind}: none` : `${kind}: ${v >= 1 ? "hit" : v >= 0.5 ? "partial" : v > 0 ? `${Math.round(v * 100)}%` : "missed"}`;

  return (
    <Panel title="Adherence">
      <Legend
        items={[
          { label: "1 workout", swatch: <span className="h-1 w-4 bg-bone" /> },
          { label: "2 meals", swatch: <span className="h-1 w-4 bg-bone" /> },
          { label: "3 cardio", swatch: <span className="h-1 w-4 bg-bone" /> },
          { label: "4 sleep 7h+", swatch: <span className="h-1 w-4 bg-bone" /> },
          { label: "Missed", swatch: <span className="h-2.5 w-2.5 bg-blood" /> },
        ]}
      />
      <div className="grid grid-cols-[1.5rem_repeat(7,1fr)] gap-1 text-center">
        <span />
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="head text-xs text-ash">{d}</span>
        ))}
        {weeks.map((w, wi) => (
          <div key={wi} className="contents">
            <span className="num self-center text-xs text-ash">{wi + 1}</span>
            {Array.from({ length: 7 }, (_, di) => {
              const c = w[di];
              if (!c) return <span key={di} />;
              const future = c.date > data.today;
              return (
                <button
                  key={di}
                  type="button"
                  onClick={() => setSel(c)}
                  aria-label={`${short(c.date)}. ${label(c.workout, "Workout")}. ${label(c.meals, "Meals")}. ${label(c.cardio, "Cardio")}. ${label(c.sleep, "Sleep")}`}
                  className={`flex aspect-square flex-col gap-px border ${c.date === data.today ? "border-bone" : "border-edge"} ${future ? "opacity-30" : ""}`}
                >
                  {[c.workout, c.meals, c.cardio, c.sleep].map((v, i) => (
                    <span key={i} className="flex-1" style={{ background: future ? COLORS.slab2 : shade(v) }} />
                  ))}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {sel && (
        <p className="num mt-3 text-sm text-bone">
          {short(sel.date)}: {label(sel.workout, "workout")}, {label(sel.meals, "meals")}, {label(sel.cardio, "cardio")}, {label(sel.sleep, "sleep")}
        </p>
      )}
    </Panel>
  );
}

function PhotoCompare({ photos }: { photos: ProgressData["photos"] }) {
  const [angle, setAngle] = useState("front");
  const dates = useMemo(() => [...new Set(photos.filter((p) => p.angle === angle).map((p) => p.date))].sort(), [photos, angle]);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [split, setSplit] = useState(50);
  const da = a ?? dates[0];
  const db = b ?? dates.at(-1);
  const pa = photos.find((p) => p.angle === angle && p.date === da);
  const pb = photos.find((p) => p.angle === angle && p.date === db);
  const select = "num h-12 w-full border-2 border-edge bg-void px-2 text-bone";

  return (
    <Panel title="Photos">
      {photos.length === 0 ? (
        <Empty>No photos yet. Take them at the Sunday check-in.</Empty>
      ) : (
        <>
          <div className="mb-3 flex gap-1.5">
            {["front", "side", "back"].map((x) => (
              <button key={x} type="button" onClick={() => setAngle(x)} aria-pressed={angle === x}
                className={`slam head h-12 flex-1 border-2 text-lg capitalize ${angle === x ? "border-bone bg-bone text-void" : "border-edge bg-slab-2 text-ash"}`}>
                {x}
              </button>
            ))}
          </div>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-ash">Before
              <select className={select} value={da ?? ""} onChange={(e) => setA(e.target.value)}>
                {dates.map((d) => <option key={d} value={d}>{short(d)}</option>)}
              </select>
            </label>
            <label className="text-xs text-ash">After
              <select className={select} value={db ?? ""} onChange={(e) => setB(e.target.value)}>
                {dates.map((d) => <option key={d} value={d}>{short(d)}</option>)}
              </select>
            </label>
          </div>
          {pa && pb ? (
            <>
              <div className="relative aspect-[3/4] w-full overflow-hidden border-2 border-edge bg-void">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${pb.id}`} alt={`${angle} on ${short(pb.date)}`} className="absolute inset-0 h-full w-full object-cover" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${pa.id}`} alt={`${angle} on ${short(pa.date)}`} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
                <div className="absolute inset-y-0 w-1 bg-blood" style={{ left: `calc(${split}% - 2px)` }} aria-hidden />
                <span className="head absolute top-2 left-2 bg-void/80 px-2 text-sm text-bone">{short(pa.date)}</span>
                <span className="head absolute top-2 right-2 bg-void/80 px-2 text-sm text-bone">{short(pb.date)}</span>
              </div>
              <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Before and after split" className="mt-3 h-12 w-full accent-[#C1121F]" />
            </>
          ) : (
            <Empty>Need two dates for this angle.</Empty>
          )}
        </>
      )}
    </Panel>
  );
}
