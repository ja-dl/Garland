import type { NextConfig } from "next";

// Sent with every response. Pages may not be framed by other sites
// (clickjacking), and browsers must not guess content types.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // How long TMDB responses are reused. After `revalidate`, the next visitor
  // still gets an instant page while a fresh copy is fetched in the background,
  // so changes on TMDB show up within about 10 minutes.
  cacheLife: {
    tmdb: {
      stale: 300, // browsers may reuse a page for 5 minutes
      revalidate: 600, // refetch from TMDB after 10 minutes
      expire: 86400, // never serve anything older than a day
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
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
