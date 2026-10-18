import "server-only"

import { isDisposableEmail } from "disposable-email-domains-js"
import { sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { signupAttempt } from "@/lib/db/schema"

const BLOCKED = (process.env.BLOCKED_SIGNUP_EMAIL_DOMAINS ?? "")
  .split(",")
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean)

const DAY = 24 * 60 * 60 * 1000

export type SignupVerdict =
  { ok: true } | { ok: false; status: 400 | 429; code: string; message: string }

export function clientIp(headers?: Headers | null) {
  if (!headers) return "unknown"
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown"
  )
}

export function validateEmail(email: string): SignupVerdict {
  const lower = email.trim().toLowerCase()
  const [local, domain] = lower.split("@")
  if (!local || !domain)
    return {
      ok: false,
      status: 400,
      code: "INVALID_EMAIL",
      message: "Enter a valid email address.",
    }
  if (local.includes("+"))
    return {
      ok: false,
      status: 400,
      code: "PLUS_SIGN",
      message: "Email addresses with '+' are not allowed.",
    }
  if (BLOCKED.some((b) => domain === b || domain.endsWith(`.${b}`)))
    return {
      ok: false,
      status: 400,
      code: "BLOCKED_DOMAIN",
      message: "This email domain is not allowed.",
    }
  if (isDisposableEmail(lower))
    return {
      ok: false,
      status: 400,
      code: "DISPOSABLE_EMAIL",
      message: "Disposable email addresses are not allowed.",
    }
  return { ok: true }
}

const delayFor = (attempts: number) =>
  Math.min(60_000 * 2 ** Math.max(0, attempts - 1), DAY)

const human = (ms: number) => {
  const minutes = Math.ceil(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`
}

export async function recordSignupAttempt(ip: string): Promise<SignupVerdict> {
  if (process.env.NODE_ENV === "development" || ip === "unknown")
    return { ok: true }
  const now = new Date()
  const [row] = await db
    .select()
    .from(signupAttempt)
    .where(sql`${signupAttempt.ip} = ${ip}`)
  const fresh = !row || now.getTime() - row.lastAt.getTime() > DAY
  const attempts = fresh ? 0 : row.count
  if (!fresh && row) {
    const resetAt = row.lastAt.getTime() + delayFor(attempts)
    if (now.getTime() < resetAt)
      return {
        ok: false,
        status: 429,
        code: "TOO_MANY_SIGNUPS",
        message: `Too many signup attempts. Try again in ${human(resetAt - now.getTime())}.`,
      }
  }
  await db
    .insert(signupAttempt)
    .values({ ip, count: attempts + 1, lastAt: now })
    .onConflictDoUpdate({
      target: signupAttempt.ip,
      set: { count: attempts + 1, lastAt: now },
    })
  return { ok: true }
}

export async function guardSignup(ip: string, email?: string) {
  const limited = await recordSignupAttempt(ip)
  if (!limited.ok) return limited
  if (email) return validateEmail(email)
  return { ok: true } as const
}
