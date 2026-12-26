import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthForm } from "@/components/auth-form"
import { AuthShell } from "@/components/auth-shell"
import { demoRoom } from "@/lib/server/demo"
import { getSession } from "@/lib/server/session"
import { safePath } from "@/lib/site"

export const metadata: Metadata = { title: "Create an account, Roomkit" }

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const safeNext = safePath(next)
  if (await getSession()) redirect(safeNext)
  return (
    <AuthShell
      room={demoRoom("bedroom")}
      title="Furnish your whole home"
      description="Free account. You bring an LLM Gateway key for the AI, we keep every room."
    >
      <AuthForm mode="signup" next={safePath(next, "/key")} />
    </AuthShell>
  )
}
