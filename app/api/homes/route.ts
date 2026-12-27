import { listPublicHomes } from "@/lib/server/homes"
import { withProducts } from "@/lib/server/hydrate"

export const dynamic = "force-dynamic"

export async function GET() {
  const homes = await listPublicHomes(6)
  return Response.json(
    { homes: homes.map(withProducts) },
    { headers: { "cache-control": "public, max-age=300" } }
  )
}
