import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep both supported loopback hostnames available to the dev server's HMR/assets.
  // Next.js applies allowedDevOrigins only in development; production behavior is unchanged.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // Cache Components stays off: the Cloudflare adapter does not fully support it yet,
  // and every page returned an error 500 with it on.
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
