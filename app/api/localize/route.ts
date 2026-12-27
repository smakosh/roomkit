import { z } from "zod"

import { COUNTRY_CODES } from "@/lib/countries"
import { PRICES_AT_ONCE } from "@/lib/limits"
import { localizeProducts } from "@/lib/server/localize"

export const maxDuration = 60

const schema = z.object({
  country: z.string().refine((c) => COUNTRY_CODES.includes(c)),
  ids: z.array(z.string().max(40)).max(PRICES_AT_ONCE),
})

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 })
  try {
    return Response.json(
      await localizeProducts(parsed.data.country, parsed.data.ids)
    )
  } catch (error) {
    console.error("[localize]", error)
    return Response.json({ error: "Could not reach IKEA" }, { status: 502 })
  }
}
