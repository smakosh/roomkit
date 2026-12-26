import { z } from "zod"

import { searchCatalog, similar } from "@/lib/server/ikea"
import { ROOM_TYPES, type Category } from "@/lib/types"

const schema = z.object({
  room: z.enum(ROOM_TYPES),
  q: z.string().max(80).default(""),
  category: z.string().max(40).optional(),
  like: z.string().max(60).optional(),
  w: z.coerce.number().min(100).max(1500).optional(),
  d: z.coerce.number().min(100).max(1500).optional(),
})

export function GET(req: Request) {
  const parsed = schema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams)
  )
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 })
  const { room, q, category, like, w, d } = parsed.data
  const size = w && d ? { w, d } : undefined
  const products =
    like && !q.trim()
      ? similar(like, room, size)
      : searchCatalog({
          query: q,
          room,
          ...(category ? { category: category as Category } : {}),
          ...(size ? { size } : {}),
        })
  return Response.json(
    { products },
    { headers: { "cache-control": "public, max-age=300" } }
  )
}
