import type { ImageItem } from "@/content/types";

/**
 * `count` random photos from `pool`, never two from the same set (shots of
 * the same subject, see content/gallery.ts). Photos without a set count as
 * their own. Returns fewer only if the pool runs out of distinct sets.
 */
export function pickPhotos(pool: readonly ImageItem[], count: number, random = Math.random): ImageItem[] {
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const seen = new Set<string>();
  const picks: ImageItem[] = [];
  for (const item of shuffled) {
    const key = item.set ?? item.src;
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(item);
    if (picks.length === count) break;
  }
  return picks;
}
