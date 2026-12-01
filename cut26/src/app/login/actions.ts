"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, AUTH_MAX_AGE_SEC, createToken, passcodeMatches } from "@/lib/auth";

export interface LoginState {
  error?: string;
}

function safeNext(raw: FormDataEntryValue | null): string {
  const s = typeof raw === "string" ? raw : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
}

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const passcode = String(form.get("passcode") ?? "");
  if (!passcodeMatches(passcode)) {
    // Slow down guessing. Single user, so a fixed delay is enough.
    await new Promise((r) => setTimeout(r, 1000));
    return { error: "Wrong passcode." };
  }
  const jar = await cookies();
  jar.set(AUTH_COOKIE, await createToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_MAX_AGE_SEC,
  });
  redirect(safeNext(form.get("next")));
}
