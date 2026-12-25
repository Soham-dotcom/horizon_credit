import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Horizon",
    short_name: "Horizon",
    description: "One business loan, seen by the owner and the lender.",
    start_url: "/open",
    display: "standalone",
    background_color: "#0c1a2d",
    theme_color: "#0c1a2d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
