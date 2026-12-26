import "server-only"

import type { z } from "zod"

import { explain, gatewayFor, missingKey, type Gateway } from "./gateway"
import { readKey } from "./key"
import { getSession, unauthorized } from "./session"

export const aiRoute = <T>(
  name: string,
  schema: z.ZodType<T>,
  run: (input: T, gateway: () => Promise<Gateway>) => Promise<object>
) =>
  async function POST(req: Request) {
    const session = await getSession()
    if (!session) return unauthorized()
    const input = schema.safeParse(await req.json().catch(() => null))
    if (!input.success)
      return Response.json({ error: "Invalid request" }, { status: 400 })
    try {
      return Response.json(
        await run(input.data, async () => {
          const key = await readKey(session.user.id)
          if (!key) throw missingKey()
          return gatewayFor(key)
        })
      )
    } catch (error) {
      const { status, message } = explain(error)
      console.error(`[${name}] ${status} ${message}`)
      return Response.json({ error: message }, { status })
    }
  }
