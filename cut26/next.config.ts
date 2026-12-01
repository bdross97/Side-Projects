import type { NextConfig } from "next";

// Single-user app where every screen reads live data behind auth, so pages
// render dynamically per request. Cache Components is left off on purpose.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
