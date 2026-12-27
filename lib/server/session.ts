import "server-only"

import { cache } from "react"
import { headers } from "next/headers"

export const getSession = cache(async () => {
  const sent = await headers()
  if (!sent.get("cookie")?.includes("session_token=")) return null
  try {
    const { auth } = await import("@/lib/auth")
    return await auth.api.getSession({ headers: sent })
  } catch (error) {
    console.error(
      "[session] database unavailable, treating as signed out",
      error
    )
    return null
  }
})

export const unauthorized = () =>
  Response.json({ error: "Sign in to continue" }, { status: 401 })
