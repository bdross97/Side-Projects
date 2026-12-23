import { describe, expect, it } from "vitest";
import { gallery } from "@/content/gallery";
import { pickPhotos } from "./pickPhotos";

describe("pickPhotos (bio collage)", () => {
  it("never repeats a photo or a set, over many random draws", () => {
    for (let run = 0; run < 5000; run++) {
      const picks = pickPhotos(gallery, 4);
      expect(picks).toHaveLength(4);
      expect(new Set(picks.map((p) => p.src)).size).toBe(4);
      expect(new Set(picks.map((p) => p.set ?? p.src)).size).toBe(4);
    }
  });

  it("keeps one of a set even when the whole pool is that set", () => {
    const plume = gallery.filter((g) => g.set === "plume");
    expect(plume.length).toBeGreaterThan(1);
    expect(pickPhotos(plume, 4)).toHaveLength(1);
  });
});
