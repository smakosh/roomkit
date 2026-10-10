"use server"

import { redirect } from "next/navigation"

import {
  grantAccess,
  passwordConfigured,
  revokeAccess,
} from "@/lib/server/access"

export type UnlockState = { error?: string }

export async function unlock(
  _prev: UnlockState,
  form: FormData
): Promise<UnlockState> {
  if (!passwordConfigured())
    return { error: "This deployment has no APP_PASSWORD set." }
  const attempt = String(form.get("password") ?? "")
  if (!attempt || !(await grantAccess(attempt))) {
    await new Promise((r) => setTimeout(r, 600))
    return { error: "Wrong password. Try again." }
  }
  redirect("/")
}

export async function lock() {
  await revokeAccess()
  redirect("/")
}
