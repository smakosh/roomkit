import { assertKey } from "@/lib/server/gateway"
import { getSession, unauthorized } from "@/lib/server/session"
import { interpret } from "@/lib/server/voice"
import { voiceRequestSchema } from "@/lib/voice"

export const maxDuration = 60

export async function POST(req: Request) {
  if (!(await getSession())) return unauthorized()
  const parsed = voiceRequestSchema.safeParse(
    await req.json().catch(() => null)
  )
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 })
  try {
    assertKey()
    return Response.json(await interpret(parsed.data))
  } catch (error) {
    console.error("[voice]", error)
    return Response.json(
      { error: error instanceof Error ? error.message : "Voice edit failed" },
      { status: 502 }
    )
  }
}
