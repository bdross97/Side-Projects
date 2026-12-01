"use client";

import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { onQueueChange, startSync } from "@/lib/offline";

/** Service worker, offline sync, and the "queued" badge. Mounted once in the layout. */
export function AppRuntime() {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    startSync();
    const off = onQueueChange(setPending);
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      off();
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (online && pending === 0) return null;
  return (
    <div
      role="status"
      className="head fixed top-[max(0.5rem,env(safe-area-inset-top))] right-3 z-50 flex items-center gap-2 border-2 border-blood bg-void px-3 py-2 text-sm text-bone"
    >
      <CloudOff size={18} strokeWidth={2.5} aria-hidden />
      {online ? `Syncing ${pending}` : pending ? `Offline. ${pending} saved` : "Offline"}
    </div>
  );
}
