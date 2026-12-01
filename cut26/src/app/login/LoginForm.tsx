"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-8 flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <input
        name="passcode"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        autoFocus
        required
        aria-label="Passcode"
        className="h-16 rounded-2xl border border-zinc-700 bg-zinc-900 px-5 text-center text-2xl tracking-[0.4em] outline-none focus:border-lime-400"
      />
      {state.error && (
        <p role="alert" className="text-center text-red-400">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-14 rounded-2xl bg-lime-400 text-lg font-bold text-black disabled:opacity-50"
      >
        {pending ? "Checking..." : "Unlock"}
      </button>
    </form>
  );
}
