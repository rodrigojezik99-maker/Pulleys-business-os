import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Pulleys Business OS",
    short_name: "Pulleys OS",
    description: "Centro de operaciones interno de Pulleys",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#222b30",
    theme_color: "#0a0f12",
    lang: "es-AR",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
