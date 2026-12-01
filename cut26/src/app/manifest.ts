import type { MetadataRoute } from "next";
import { APP_NAME, APP_SHORT, BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_SHORT,
    description: "13 weeks. Cut the fat, keep the muscle.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: BRAND.void,
    theme_color: BRAND.void,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
