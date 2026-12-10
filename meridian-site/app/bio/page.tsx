import type { Metadata } from "next";
import { Container } from "@/components/Container";
import { BioCollage } from "@/components/BioCollage";
import { MediaSlot } from "@/components/MediaSlot";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { site } from "@/content/site";

export const metadata: Metadata = { title: site.bio.title };

export default function BioPage() {
  const { bio } = site;
  return (
    <div className="overflow-x-clip">
      <Container className="py-16">
        <Reveal>
          <SectionHeading as="h1" className="mb-20">
            {bio.title}
          </SectionHeading>
        </Reveal>
        <div className="grid gap-20 pb-16 md:grid-cols-12 md:items-center md:gap-12">
          <div className="relative md:col-span-6 lg:col-span-5 lg:col-start-2">
            <Reveal>
              <MediaSlot item={bio.portrait} eager className="h-auto w-full" />
            </Reveal>
            <BioCollage />
          </div>
          <div className="md:col-span-6 md:pl-16 lg:col-span-5 lg:pl-24">
            <Reveal>
              <div className="space-y-5 text-lg leading-relaxed sm:text-xl">
                {bio.text.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </div>
              {bio.influences.length > 0 && (
                <p className="mt-8 text-sm text-ink/70">
                  {bio.influencesLabel}: {bio.influences.join(", ")}
                </p>
              )}
            </Reveal>
          </div>
        </div>
      </Container>
    </div>
  );
}
