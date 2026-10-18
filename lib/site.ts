const fromEnv =
  process.env.NEXT_PUBLIC_APP_URL ??
  process.env.BETTER_AUTH_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined) ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ??
  "http://localhost:3000"

export const SITE_URL = fromEnv.replace(/\/$/, "")

export const safePath = (next: string | null | undefined, fallback = "/") =>
  next && /^\/(?![\/\\])/.test(next) ? next : fallback
export const metadataBase = new URL(SITE_URL)
