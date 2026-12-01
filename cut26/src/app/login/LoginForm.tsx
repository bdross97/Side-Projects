"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="mt-6 flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <input
        name="passcode"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        autoFocus
        required
        aria-label="Passcode"
        className="num h-18 border-2 border-edge bg-slab px-5 text-center text-[32px] tracking-[0.4em] text-bone outline-none focus:border-blood"
      />
      {state.error && (
        <p role="alert" className="border-l-4 border-blood pl-3 text-bone">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Checking..." : "Unlock"}
      </Button>
    </form>
  );
}
