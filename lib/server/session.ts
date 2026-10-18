import "server-only"

import { headers } from "next/headers"

import { auth } from "@/lib/auth"

export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}

export const unauthorized = () =>
  Response.json({ error: "Sign in to continue" }, { status: 401 })
