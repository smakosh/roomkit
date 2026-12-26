import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/components/auth-shell"
import { KeyForm } from "@/components/key-form"
import { demoRoom } from "@/lib/server/demo"
import { checkKey } from "@/lib/server/gateway"
import { readKey } from "@/lib/server/key"
import { getSession } from "@/lib/server/session"
import { safePath } from "@/lib/site"

export const metadata: Metadata = { title: "Your LLM Gateway key, Roomkit" }

export default async function KeyPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const session = await getSession()
  if (!session) redirect("/login?next=/key")
  const { next } = await searchParams
  const key = await readKey(session.user.id)
  return (
    <AuthShell
      room={demoRoom("living")}
      title={key ? "Your LLM Gateway key" : "One key and you’re in"}
      description="It picks your furniture, listens to your requests and develops the photos."
    >
      <KeyForm
        linked={
          key ? { tail: key.slice(-4), check: await checkKey(key) } : null
        }
        next={safePath(next, "/studio")}
      />
    </AuthShell>
  )
}
