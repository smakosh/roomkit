import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { AuthShell } from "@/components/auth-shell"
import { demoRoom } from "@/lib/server/demo"
import { getSession } from "@/lib/server/session"
import { safePath } from "@/lib/site"

export const metadata: Metadata = { title: "Sign in — Roomkit" }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const safeNext = safePath(next)
  if (await getSession()) redirect(safeNext)
  return (
    <AuthShell
      room={demoRoom("living")}
      title="Welcome back"
      description="Sign in to pick up your homes where you left them."
    >
      <AuthForm mode="login" next={safeNext} />
    </AuthShell>
  )
}
