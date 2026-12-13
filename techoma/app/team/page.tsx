import type { Metadata } from "next";
import { DecodeText } from "@/components/motion/DecodeText";
import { TeamCard } from "@/components/ui/TeamCard";
import { RosterCard } from "@/components/ui/RosterCard";
import { team } from "@/content/team";

export const metadata: Metadata = {
  title: "Team",
  description: "The people behind The TECHOMA.",
};

function instagramHandle(url: string) {
  const match = url.match(/instagram\.com\/([^/?]+)/);
  return match ? `@${match[1]}` : "";
}

export default function TeamPage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-24">
      <DecodeText eyebrow="CREW" as="h1" className="mb-16 text-4xl md:text-5xl">
        Team
      </DecodeText>

      <div className="grid grid-cols-1 gap-16 sm:grid-cols-2">
        {team.map((member) =>
          member.photoSrc ? (
            <RosterCard
              key={member.id}
              dj={{
                id: member.id,
                name: member.name,
                instagramHandle: instagramHandle(member.instagram),
                instagramUrl: member.instagram,
                photoSrc: member.photoSrc,
              }}
            />
          ) : (
            <TeamCard key={member.id} member={member} />
          ),
        )}
      </div>
    </div>
  );
}
