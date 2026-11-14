import "server-only"

import { headers } from "next/headers"

import { auth } from "@/lib/auth"

export async function getSession() {
  try {
    return await auth.api.getSession({ headers: await headers() })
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
