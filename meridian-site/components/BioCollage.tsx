"use client";

import { useEffect, useState } from "react";
import { Float } from "@/components/Float";
import { MediaSlot } from "@/components/MediaSlot";
import { Reveal } from "@/components/Reveal";
import { gallery } from "@/content/gallery";
import { site } from "@/content/site";
import type { ImageItem } from "@/content/types";

// Where each photo sits on the portrait, its size, and scroll drift.
// Phone offsets stay small so nothing pokes past the screen edge.
const SPOTS = {
  "top-left": { place: "-left-3 -top-6 sm:-left-12 sm:-top-12", size: "w-20 sm:w-36", drift: 24 },
  "top-right": { place: "-right-3 -top-10 sm:-right-20 sm:-top-20", size: "w-24 sm:w-44", drift: 40 },
  left: { place: "-left-4 top-1/2 sm:-left-8", size: "w-16 sm:w-28", drift: 18 },
  "bottom-right": { place: "-right-3 -bottom-10 sm:-right-20 sm:-bottom-28", size: "w-24 sm:w-48", drift: 32 },
} as const;

// Any gallery photo except the home hero, so the bio never repeats it.
const POOL = gallery.filter((g) => g.src !== site.hero.image.src);

function pick(count: number): ImageItem[] {
  const pool = [...POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/**
 * The small photos around the bio portrait. The static HTML has the ones set
 * in content/site.ts (also the no-JS fallback); each visit then swaps in a
 * fresh random set from the gallery while the tiles are still fading in.
 */
export function BioCollage() {
  const { collage } = site.bio;
  const [picks, setPicks] = useState<ImageItem[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- random on the client only, after hydration
    setPicks(pick(collage.length));
  }, [collage.length]);

  return collage.map(({ spot, image }, i) => {
    const s = SPOTS[spot];
    return (
      <div key={spot} className={`absolute z-10 ${s.place} ${s.size} ${spot === "left" ? "-translate-y-1/2" : ""}`}>
        <Float distance={s.drift}>
          <Reveal delay={0.2}>
            <div className="shadow-lg shadow-ink/25">
              <MediaSlot item={picks?.[i] ?? image} useThumb className="aspect-[4/5] h-auto w-full" />
            </div>
          </Reveal>
        </Float>
      </div>
    );
  });
}
