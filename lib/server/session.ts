import "server-only"

import { headers } from "next/headers"

import { auth } from "@/lib/auth"

export async function getSession() {
  const sent = await headers()
  try {
    return await auth.api.getSession({ headers: sent })
  } catch (error) {
    console.error(
      "[session] database unavailable, treating as signed out",
      error
    )
    return null
  }
}

export const unauthorized = () =>
  Response.json({ error: "Sign in to continue" }, { status: 401 })
