import type { MetadataRoute } from "next";

/** Lets "Add to Home Screen" install Episode Club as a full-screen, dark app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Episode Club",
    short_name: "Episode Club",
    description: "A midnight-screening club for TV shows, with friends.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0d0b0a",
    theme_color: "#0d0b0a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
