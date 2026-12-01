"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { primeAudio } from "@/components/controls";
import { send } from "@/lib/offline";
import { COPY } from "@/lib/copy";

export function BeginButton({ date }: { date: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-4">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          primeAudio();
          setBusy(true);
          const res = await send<{ id: number }>("/api/sessions", "POST", { date }, { queue: false });
          if (res.ok && res.data?.id) router.push(`/workout/${res.data.id}`);
          else {
            setBusy(false);
            setError(res.error ?? "Couldn't start.");
          }
        }}
        className="slam head flex min-h-16 w-full items-center justify-center border-2 border-blood bg-blood text-[26px] text-bone shadow-[4px_4px_0_#000] disabled:opacity-50"
      >
        {busy ? "Loading..." : COPY.workoutStart}
      </button>
      {error && <p role="alert" className="mt-2 border-l-4 border-blood pl-3 text-sm text-bone">{error}</p>}
    </div>
  );
}
