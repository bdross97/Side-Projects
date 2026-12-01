import "server-only";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, verifyToken } from "./auth";

/** Defense in depth for route handlers, on top of the proxy check. */
export async function requireAuth(): Promise<NextResponse | null> {
  const jar = await cookies();
  if (await verifyToken(jar.get(AUTH_COOKIE)?.value)) return null;
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}
