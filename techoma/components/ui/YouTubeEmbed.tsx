import { MicroLabel } from "@/components/ui/MicroLabel";

/**
 * YouTube's official embed — never autoplays, so this never fights a
 * visitor's browser autoplay-with-sound block.
 */
export function YouTubeEmbed({
  url,
  label,
  title,
}: {
  url: string;
  label: string;
  title: string;
}) {
  const videoId = url.match(/(?:youtu\.be\/|[?&]v=)([a-zA-Z0-9_-]{11})/)?.[1];
  if (!videoId) return null;

  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-center">
      <MicroLabel className="mb-4 block">{label}</MicroLabel>
      <div className="aspect-video overflow-hidden rounded-lg border border-neutral-800">
        <iframe
          title={title}
          src={`https://www.youtube.com/embed/${videoId}`}
          width="100%"
          height="100%"
          style={{ border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
    </div>
  );
}
