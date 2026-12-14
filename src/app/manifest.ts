import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Connect Coach",
    short_name: "Connect Coach",
    description: "Verified 1-on-1 coaching marketplace in Hong Kong",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#14243b",
    orientation: "portrait",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
