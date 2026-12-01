import "server-only";
import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { requireAuth } from "@/lib/server-auth";
import { isIsoDate } from "@/lib/time";

export class BadRequest extends Error {}

type Handler<C> = (req: Request, ctx: C) => Promise<unknown>;

/** Auth check, DB check, JSON in/out, 400 on BadRequest. */
export function route<C = unknown>(handler: Handler<C>) {
  return async (req: Request, ctx: C) => {
    const denied = await requireAuth();
    if (denied) return denied;
    if (!hasDb()) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
    try {
      const out = await handler(req, ctx);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (err) {
      if (err instanceof BadRequest) return NextResponse.json({ error: err.message }, { status: 400 });
      console.error(err);
      return NextResponse.json({ error: "Server error" }, { status: 500 });
    }
  };
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const b = await req.json();
    if (b && typeof b === "object") return b as Record<string, unknown>;
  } catch {}
  throw new BadRequest("Expected a JSON body");
}

export function date(v: unknown, name = "date"): string {
  if (typeof v === "string" && isIsoDate(v)) return v;
  throw new BadRequest(`${name} must be YYYY-MM-DD`);
}

export function num(v: unknown, name: string, min: number, max: number): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) {
    throw new BadRequest(`${name} must be ${min} to ${max}`);
  }
  return n;
}

export function optNum(v: unknown, name: string, min: number, max: number): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  return num(v, name, min, max);
}

export function str(v: unknown, name: string, max = 200): string {
  if (typeof v === "string" && v.length > 0 && v.length <= max) return v;
  throw new BadRequest(`${name} is required`);
}
