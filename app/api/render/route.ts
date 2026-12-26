import { renderRequestSchema } from "@/lib/schemas"
import { aiRoute } from "@/lib/server/ai-route"
import { renderRoomImage } from "@/lib/server/render"

export const maxDuration = 300

export const POST = aiRoute("render", renderRequestSchema, async (o, gateway) =>
  renderRoomImage(await gateway(), o)
)
