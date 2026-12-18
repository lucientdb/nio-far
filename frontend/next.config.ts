import type { NextConfig } from "next";

// BACKEND_URL : adresse du backend (ex. https://nio-far-api.onrender.com).
// Les appels /api/* du navigateur passent par Next.js, donc pas de souci de CORS.
const BACKEND = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  // Ne pas retirer la barre oblique finale de /api/xxx/ : sinon Next redirige vers /api/xxx,
  // FastAPI redirige à son tour vers son propre domaine et le navigateur bloque (CORS).
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*/",
        destination: `${BACKEND}/api/:path*/`,
      },
      {
        source: "/api/:path*",
        destination: `${BACKEND}/api/:path*`,
      },
      {
        source: "/static/:path*",
        destination: `${BACKEND}/static/:path*`,
      },
    ];
  },
};

export default nextConfig;
