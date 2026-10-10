import "server-only"

import { cookies, headers } from "next/headers"

export const ACCESS_COOKIE = "roomkit_access"
const MAX_AGE = 60 * 60 * 24 * 30

async function tokenFor(password: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("roomkit-access-v1")
  )
  return Array.from(new Uint8Array(sig), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("")
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function isHttps() {
  const h = await headers()
  const proto = h.get("x-forwarded-proto")?.split(",")[0].trim()
  if (proto) return proto === "https"
  const host = h.get("host") ?? ""
  return !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
}

export const passwordConfigured = () => Boolean(process.env.APP_PASSWORD)

export async function hasAccess() {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value
  const password = process.env.APP_PASSWORD
  if (!password) return false
  return Boolean(token) && safeEqual(token!, await tokenFor(password))
}

export async function grantAccess(attempt: string) {
  const password = process.env.APP_PASSWORD
  if (!password) return false
  const [expected, given] = await Promise.all([
    tokenFor(password),
    tokenFor(attempt),
  ])
  if (!safeEqual(expected, given)) return false
  ;(await cookies()).set(ACCESS_COOKIE, expected, {
    httpOnly: true,
    secure: await isHttps(),
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  })
  return true
}

export async function revokeAccess() {
  ;(await cookies()).delete(ACCESS_COOKIE)
}

export const unauthorized = () =>
  Response.json({ error: "Password required" }, { status: 401 })
