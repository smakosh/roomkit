import type { Metadata } from "next"

import { AuthForm } from "@/components/auth-form"
import { AuthShell } from "@/components/auth-shell"
import { demoRoom } from "@/lib/server/demo"

export const dynamic = "error"
export const metadata: Metadata = { title: "Create an account, Roomkit" }

export default function SignupPage() {
  return (
    <AuthShell
      room={demoRoom("bedroom")}
      title="Furnish your whole home"
      description="Free account. You bring an LLM Gateway key for the AI, we keep every room."
    >
      <AuthForm mode="signup" />
    </AuthShell>
  )
}
