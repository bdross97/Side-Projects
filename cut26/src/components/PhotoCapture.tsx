"use client";

import { Camera, ImageUp, RefreshCw, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { resizeToJpeg } from "@/lib/image";

type Angle = "front" | "side" | "back";

/**
 * Live camera with a ghost of the Week 1 photo on top so framing matches.
 * Falls back to the system picker if the camera can't open.
 */
export function PhotoCapture({
  date,
  angle,
  ghostId,
  existingId,
  onSaved,
}: {
  date: string;
  angle: Angle;
  ghostId: number | null;
  existingId: number | null;
  onSaved: (id: number) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState(existingId);

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setLive(false);
  };
  useEffect(() => stop, []);

  async function open(f = facing) {
    setError(null);
    stop();
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: f, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      stream.current = s;
      setLive(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      setError("Camera blocked. Pick a photo instead.");
      file.current?.click();
    }
  }

  async function upload(blob: Blob) {
    setBusy(true);
    setError(null);
    try {
      const jpeg = await resizeToJpeg(blob instanceof Blob ? blob : blob);
      const form = new FormData();
      form.set("date", date);
      form.set("angle", angle);
      form.set("file", jpeg, `${angle}.jpg`);
      const res = await fetch("/api/photos", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      setSavedId(data.id);
      onSaved(data.id);
      stop();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function snap() {
    const v = video.current;
    if (!v) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext("2d")!;
    if (facing === "user") {
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (blob) await upload(blob);
  }

  function timed() {
    let n = 5;
    setCount(n);
    const t = setInterval(() => {
      n -= 1;
      if (n <= 0) {
        clearInterval(t);
        setCount(null);
        void snap();
      } else setCount(n);
    }, 1000);
  }

  return (
    <div className="slab p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="head text-xl capitalize text-bone">{angle}</p>
        {savedId && <span className="head border-2 border-acid bg-acid px-2 py-0.5 text-xs text-void">Saved</span>}
      </div>

      <div className="relative aspect-[3/4] w-full overflow-hidden border-2 border-edge bg-void">
        {live ? (
          <video ref={video} playsInline muted className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`} />
        ) : savedId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/photos/${savedId}`} alt={`${angle} photo`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-ash">
            Same spot, same light, same time of day. Relaxed, not flexed.
          </div>
        )}
        {live && ghostId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/photos/${ghostId}`} alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35" />
        )}
        {count != null && (
          <div className="num absolute inset-0 flex items-center justify-center bg-black/40 text-[120px] text-bone">{count}</div>
        )}
      </div>

      {error && <p role="alert" className="mt-2 border-l-4 border-blood pl-3 text-sm text-bone">{error}</p>}

      <div className="mt-2 grid grid-cols-3 gap-2">
        {live ? (
          <>
            <button type="button" disabled={busy} onClick={snap} className="slam head col-span-1 flex h-14 items-center justify-center gap-1 border-2 border-blood bg-blood text-lg text-bone">
              <Camera size={20} strokeWidth={2.5} aria-hidden /> Snap
            </button>
            <button type="button" disabled={busy} onClick={timed} className="slam head flex h-14 items-center justify-center gap-1 border-2 border-edge bg-slab-2 text-lg text-bone">
              <Timer size={20} strokeWidth={2.5} aria-hidden /> 5s
            </button>
            <button
              type="button"
              aria-label="Flip camera"
              onClick={() => {
                const f = facing === "user" ? "environment" : "user";
                setFacing(f);
                void open(f);
              }}
              className="slam flex h-14 items-center justify-center border-2 border-edge bg-slab-2 text-bone"
            >
              <RefreshCw size={22} strokeWidth={2.5} aria-hidden />
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => open()} className="slam head col-span-2 flex h-14 items-center justify-center gap-2 border-2 border-blood bg-blood text-lg text-bone">
              <Camera size={20} strokeWidth={2.5} aria-hidden /> {busy ? "Uploading..." : savedId ? "Retake" : "Camera"}
            </button>
            <button type="button" disabled={busy} onClick={() => file.current?.click()} aria-label="Pick a photo" className="slam flex h-14 items-center justify-center border-2 border-edge bg-slab-2 text-bone">
              <ImageUp size={22} strokeWidth={2.5} aria-hidden />
            </button>
          </>
        )}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
