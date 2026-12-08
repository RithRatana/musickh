import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use standalone output for Docker builds; Vercel manages its own Next.js output.
  ...(process.env.BUILD_TARGET === "docker" ? { output: "standalone" } : {}),
  allowedDevOrigins: ["localhost", "127.0.0.1", "studio.localhost", "admin.localhost"],
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
        ],
      },
    ];
  },
  async rewrites() {
    const defaultTarget =
      process.env.NODE_ENV === "development"
        ? "http://127.0.0.1:8000/api/v1"
        : "https://api.musickh.com/api/v1";
    const apiTarget = (
      process.env.API_INTERNAL_URL || defaultTarget
    ).replace(/\/$/, "");
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiTarget}/:path*`,
      },
    ];
  },
};

export default nextConfig;
