import { existsSync } from "node:fs"

import { initPloyForDev } from "@meetploy/nextjs"
import type { NextConfig } from "next"

const HEADERS = {
  "Content-Security-Policy":
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=(self)",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  logging: { serverFunctions: false },
  // A home filled up to every number in lib/limits.ts is 1.4 MB.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  headers: async () => [
    {
      source: "/(.*)",
      headers: Object.entries(HEADERS).map(([key, value]) => ({ key, value })),
    },
  ],
  turbopack: {
    rules: {
      "*.md": { loaders: ["raw-loader"], as: "*.js" },
    },
  },
}

export default async function config() {
  if (process.env.NODE_ENV === "development") {
    if (existsSync(".dev.vars")) process.loadEnvFile(".dev.vars")
    await initPloyForDev()
  }
  return nextConfig
}
