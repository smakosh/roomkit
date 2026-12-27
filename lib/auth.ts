import "server-only"

import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { nextCookies } from "better-auth/next-js"
import { captcha } from "better-auth/plugins"

import { db } from "@/lib/db"
import * as schema from "@/lib/db/schema"
import { clientIp, guardSignup } from "@/lib/server/signup-guard"

const turnstileSecret = process.env.TURNSTILE_SECRET_KEY

// Preview deployments live on per-branch and per-commit hosts, so the auth base URL
// follows the request host when it matches one of these patterns.
const allowedHosts = (process.env.BETTER_AUTH_ALLOWED_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim())
  .filter(Boolean)

export const auth = betterAuth({
  appName: "Roomkit",
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (allowedHosts.length
      ? { allowedHosts, fallback: process.env.NEXT_PUBLIC_APP_URL }
      : process.env.NEXT_PUBLIC_APP_URL),
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  rateLimit: {
    enabled: process.env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/get-session": false,
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip", "x-real-ip", "x-forwarded-for"],
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (!ctx.path.startsWith("/sign-up")) return
      const body = ctx.body as { email?: string } | undefined
      const verdict = await guardSignup(clientIp(ctx.headers), body?.email)
      if (!verdict.ok)
        throw new APIError(
          verdict.status === 429 ? "TOO_MANY_REQUESTS" : "BAD_REQUEST",
          {
            message: verdict.message,
            code: verdict.code,
          }
        )
    }),
  },
  plugins: [
    ...(turnstileSecret
      ? [
          captcha({
            provider: "cloudflare-turnstile",
            secretKey: turnstileSecret,
          }),
        ]
      : []),
    nextCookies(),
  ],
})

export type Session = typeof auth.$Infer.Session
