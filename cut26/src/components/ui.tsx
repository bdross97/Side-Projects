import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { Activity, Check, Flame, Route, ScrollText, Settings, type LucideProps } from "lucide-react";
import { APP_NAME, BRAND, MONOGRAM } from "@/lib/brand";

type Icon = ComponentType<LucideProps>;

export function Monogram({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <rect width="100" height="100" fill={BRAND.void} />
      <path fill={BRAND.blood} d={MONOGRAM.slash} />
      <g fill={BRAND.bone} fillRule="evenodd" stroke={BRAND.void} strokeWidth="3" paintOrder="stroke">
        <path d={MONOGRAM.i} />
        <path d={MONOGRAM.p} />
      </g>
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <Monogram size={36} />
      <span className="ink-sm text-[24px] text-bone">{APP_NAME}</span>
    </div>
  );
}

/** Blackletter screen header with a themed subhead. */
export function PageHeader({ title, sub, kicker }: { title: string; sub: string; kicker?: ReactNode }) {
  return (
    <header className="pt-1">
      {kicker && <div className="head text-sm text-ash">{kicker}</div>}
      <h1 className="ink mt-1 text-[52px] text-bone">{title}</h1>
      <p className="mt-2 text-base text-ash">{sub}</p>
    </header>
  );
}

export function Rule({ kind = "torn" }: { kind?: "torn" | "barbed" | "slash" }) {
  const cls = { torn: "rule-torn", barbed: "rule-barbed", slash: "rule-slash" }[kind];
  return <div aria-hidden className={`${cls} w-full`} />;
}

export function Card({
  title,
  icon: IconCmp,
  right,
  children,
  tone = "default",
}: {
  title?: ReactNode;
  icon?: Icon;
  right?: ReactNode;
  children: ReactNode;
  tone?: "default" | "blood";
}) {
  return (
    <section className={`${tone === "blood" ? "slab-blood" : "slab"} p-4`}>
      {(title || right) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {title && (
            <h2 className="head flex items-center gap-2 text-[22px] text-bone">
              {IconCmp && (
                <IconCmp
                  size={22}
                  strokeWidth={2.5}
                  className={tone === "blood" ? "text-blood" : "text-bone"}
                  aria-hidden
                />
              )}
              {title}
            </h2>
          )}
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "blood" | "acid" }) {
  const cls = {
    default: "border-edge bg-slab-2 text-bone",
    blood: "border-blood bg-blood text-bone",
    acid: "border-acid bg-acid text-void",
  }[tone];
  return <span className={`head inline-flex items-center whitespace-nowrap border-2 px-2 py-1 text-[13px] ${cls}`}>{children}</span>;
}

/** Bone text with a red bar. Use for alerts so small text never relies on red for contrast. */
export function Alert({ children }: { children: ReactNode }) {
  return <p className="border-l-4 border-blood pl-3 text-sm text-bone">{children}</p>;
}

/** Read-only check row. Becomes tappable once logging ships. */
export function CheckRow({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3">
      <span
        aria-hidden
        className={`flex h-8 w-8 shrink-0 items-center justify-center border-2 ${
          done ? "border-acid bg-acid text-void" : "border-ash"
        }`}
      >
        {done && <Check size={20} strokeWidth={3.5} />}
      </span>
      <span className={done ? "text-ash line-through" : "text-bone"}>{children}</span>
      <span className="sr-only">{done ? "(done)" : "(not done)"}</span>
    </div>
  );
}

export function Button({
  children,
  variant = "blood",
  disabled,
  type = "button",
}: {
  children: ReactNode;
  variant?: "blood" | "slab";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const cls =
    variant === "blood"
      ? "bg-blood text-bone border-blood shadow-[4px_4px_0_#000]"
      : "bg-slab-2 text-bone border-edge shadow-[4px_4px_0_#000]";
  return (
    <button
      type={type}
      disabled={disabled}
      className={`slam head flex min-h-14 w-full items-center justify-center border-2 px-4 text-[22px] disabled:opacity-45 ${cls}`}
    >
      {children}
    </button>
  );
}

/** Inline disclosure for "Why this changed" and other details. */
export function Why({ label = "Why", children }: { label?: string; children: ReactNode }) {
  return (
    <details>
      <summary className="head inline-flex min-h-12 items-center text-[15px] text-bone underline decoration-blood decoration-2 underline-offset-4">
        {label}
      </summary>
      <div className="pb-2 text-sm text-bone">{children}</div>
    </details>
  );
}

const NAV: { href: string; label: string; icon: Icon }[] = [
  { href: "/", label: "Today", icon: Flame },
  { href: "/progress", label: "Progress", icon: Activity },
  { href: "/path", label: "Path", icon: Route },
  { href: "/plan", label: "Plan", icon: ScrollText },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-edge bg-void pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-md">
        {NAV.map((n) => {
          const on = active === n.href;
          return (
            <li key={n.href} className="flex-1">
              <Link
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`head flex h-16 flex-col items-center justify-center gap-1 border-t-4 text-[13px] ${
                  on ? "border-blood text-bone" : "border-transparent text-ash"
                }`}
              >
                <n.icon size={22} strokeWidth={2.5} className={on ? "text-blood" : ""} aria-hidden />
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function Screen({ children, active }: { children: ReactNode; active: string }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
        <Wordmark />
        {children}
      </main>
      <BottomNav active={active} />
    </>
  );
}
