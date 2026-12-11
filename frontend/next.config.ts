import type { NextConfig } from "next";

const mlServiceUrl = (process.env.ML_SERVICE_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/ml/:path*",
        destination: `${mlServiceUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
