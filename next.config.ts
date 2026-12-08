import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  partialPrefetching: true,
  // Lets phones on the same Wi-Fi load the dev server (e.g. http://192.168.1.6:3000/register).
  // Development only; has no effect on production builds.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local", ...(process.env.DEV_ORIGINS?.split(",").filter(Boolean) ?? [])],
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    serverActions: {
      // Photos (≤ 2 MB) and template backgrounds (≤ 4 MB) are uploaded through server actions.
      // Vercel Functions accept request bodies up to 4.5 MB.
      bodySizeLimit: "4.5mb",
    },
  },
  async redirects() {
    // Passport QR codes encode HTTPS://HOST/P/DELK8S000123 (upper case keeps the code small).
    return [
      { source: "/P/:number", destination: "/admin/scan?p=:number", permanent: false },
      { source: "/p/:number", destination: "/admin/scan?p=:number", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Attendee-facing app: keep every page out of search engines.
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Camera for the organiser QR scanner (same origin only).
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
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
