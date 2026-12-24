import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Volver a una sección vista hace menos de 30 s es instantáneo. Guardar algo limpia esta memoria,
    // así que solo puede quedar viejo (hasta 30 s) lo que cambió otra persona.
    staleTimes: { dynamic: 30 },
  },
  async headers() {
    return [
      {
        // El service worker siempre se pide fresco para que las actualizaciones lleguen enseguida.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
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
