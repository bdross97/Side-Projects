import Link from "next/link";
import type { ReactNode } from "react";

export function Card({
  title,
  right,
  children,
  tone = "default",
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  tone?: "default" | "accent" | "warn" | "muted";
}) {
  const border = {
    default: "border-zinc-800",
    accent: "border-lime-400/60",
    warn: "border-amber-400/60",
    muted: "border-zinc-800 opacity-60",
  }[tone];
  return (
    <section className={`rounded-3xl border ${border} bg-zinc-900 p-5`}>
      {(title || right) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = "default",
}: {
  children: ReactNode;
  tone?: "default" | "accent" | "warn";
}) {
  const cls = {
    default: "bg-zinc-800 text-zinc-200",
    accent: "bg-lime-400 text-black",
    warn: "bg-amber-400 text-black",
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>
      {children}
    </span>
  );
}

/** Read-only check row. Becomes tappable once logging ships. */
export function CheckRow({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span
        aria-hidden
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${
          done ? "border-lime-400 bg-lime-400 text-black" : "border-zinc-600"
        }`}
      >
        {done ? "✓" : ""}
      </span>
      <span className={done ? "text-zinc-400 line-through" : ""}>{children}</span>
    </div>
  );
}

/** Inline disclosure for "Why this changed" and other details. */
export function Why({ label = "Why", children }: { label?: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="inline-flex min-h-12 items-center text-sm font-semibold text-lime-400 underline underline-offset-4">
        {label}
      </summary>
      <div className="pb-2 text-sm text-zinc-300">{children}</div>
    </details>
  );
}

const NAV = [
  { href: "/", label: "Today" },
  { href: "/plan", label: "Plan" },
];

export function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-zinc-800 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto flex max-w-md">
        {NAV.map((n) => (
          <li key={n.href} className="flex-1">
            <Link
              href={n.href}
              className={`flex h-16 items-center justify-center text-base font-semibold ${
                active === n.href ? "text-lime-400" : "text-zinc-400"
              }`}
            >
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Screen({ children, active }: { children: ReactNode; active: string }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
        {children}
      </main>
      <BottomNav active={active} />
    </>
  );
}
