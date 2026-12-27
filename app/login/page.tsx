import type { Metadata } from "next"

import { AuthForm } from "@/components/auth-form"
import { AuthShell } from "@/components/auth-shell"
import { demoRoom } from "@/lib/server/demo"

export const dynamic = "error"
export const metadata: Metadata = { title: "Sign in, Roomkit" }

export default function LoginPage() {
  return (
    <AuthShell
      room={demoRoom("living")}
      title="Welcome back"
      description="Sign in to pick up your homes where you left them."
    >
      <AuthForm mode="login" />
    </AuthShell>
  )
}
