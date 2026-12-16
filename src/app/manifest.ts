import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pulleys Business OS",
    short_name: "Pulleys OS",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0b0e",
    theme_color: "#4f46e5",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
