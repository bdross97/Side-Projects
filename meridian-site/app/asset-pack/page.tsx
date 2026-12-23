import { statSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { Container } from "@/components/Container";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { assetPack } from "@/content/assetPack";
import { site } from "@/content/site";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: site.assetPack.title,
  description: site.assetPack.intro,
};

const DIR = "/asset-pack/";

// Read at build time, so the sizes never go stale.
function size(file: string): string {
  const bytes = statSync(join(process.cwd(), "public", DIR, file)).size;
  return bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.round(bytes / 1e3)} KB`;
}

export default function AssetPackPage() {
  const copy = site.assetPack;
  return (
    <Container className="py-16">
      <Reveal>
        <SectionHeading as="h1">{copy.title}</SectionHeading>
        <p className="mb-10 mt-1 max-w-xl text-lg text-ink/70">{copy.intro}</p>
        <a
          href={asset(DIR + assetPack.zip)}
          download
          className="line-sweep font-display text-2xl font-light text-accent sm:text-3xl"
        >
          {copy.downloadAllLabel}
        </a>
        <p className="mt-2 text-sm text-ink/70">
          .zip, {size(assetPack.zip)}, {assetPack.files.length} files
        </p>
      </Reveal>

      <ul className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {assetPack.files.map((f, i) => (
          <li key={f.file}>
            <Reveal delay={(i % 3) * 0.1}>
              <a href={asset(DIR + f.file)} download className="group block">
                <div
                  className={`flex aspect-[4/3] items-center justify-center p-6 ${
                    f.tile === "dark" ? "bg-ink" : "border border-white/60 bg-white/45"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset(DIR + f.preview)}
                    alt={`${f.label} preview`}
                    loading="lazy"
                    decoding="async"
                    className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-3 font-medium">{f.label}</p>
                <p className="text-sm text-ink/70">
                  {f.note} · {size(f.file)}
                </p>
                <span className="line-sweep mt-1 inline-block text-sm text-accent">{copy.downloadLabel}</span>
              </a>
            </Reveal>
          </li>
        ))}
      </ul>

      <p className="mt-16 text-sm text-ink/70">
        {copy.contactNote}{" "}
        <a href={`mailto:${site.email}`} className="line-sweep text-accent">
          {site.email}
        </a>
      </p>
    </Container>
  );
}
