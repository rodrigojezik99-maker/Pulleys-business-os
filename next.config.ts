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
  async redirects() {
    // Instagram pasó a Marketing e Inbox a Notas: los enlaces viejos (favoritos, avisos ya enviados) siguen andando.
    return [
      { source: "/inbox/instagram/:path*", destination: "/marketing/mensajes/:path*", permanent: false },
      { source: "/inbox", destination: "/notas", permanent: false },
      { source: "/instagram/:path*", destination: "/marketing/:path*", permanent: false },
    ];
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
