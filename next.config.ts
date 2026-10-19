import { initPloyForDev } from "@meetploy/nextjs"
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    rules: {
      "*.md": { loaders: ["raw-loader"], as: "*.js" },
    },
  },
}

export default async function config() {
  if (process.env.NODE_ENV === "development") await initPloyForDev()
  return nextConfig
}
