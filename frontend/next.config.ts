import type { NextConfig } from "next";

// BACKEND_URL : adresse du backend (ex. https://nio-far-api.onrender.com).
// Les appels /api/* du navigateur passent par Next.js, donc pas de souci de CORS.
const BACKEND = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

// En-têtes de sécurité appliqués à toutes les pages du site.
// La CSP autorise ce que l'application utilise réellement :
// - images Cloudinary (avatars) et data: (aperçus)
// - YouTube en iframe (page médias)
// - l'envoi du formulaire de contact vers Web3Forms
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://i.ytimg.com",
  "media-src 'self' https://res.cloudinary.com blob:",
  "font-src 'self' data:",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://inquiry.withpersona.com",
  "connect-src 'self' https://api.web3forms.com https://api.cloudinary.com",
  "form-action 'self' https://api.web3forms.com",
  "upgrade-insecure-requests",
].join("; ");

// Micro : réservé à notre propre site (assistant vocal), jamais aux contenus intégrés.
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=(self), camera=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Content-Security-Policy", value: CSP },
];

const nextConfig: NextConfig = {
  // Ne pas retirer la barre oblique finale de /api/xxx/ : sinon Next redirige vers /api/xxx,
  // FastAPI redirige à son tour vers son propre domaine et le navigateur bloque (CORS).
  skipTrailingSlashRedirect: true,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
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
