import { aiRoute } from "@/lib/server/ai-route"
import { interpret } from "@/lib/server/voice"
import { voiceRequestSchema } from "@/lib/voice"

export const maxDuration = 60

export const POST = aiRoute("voice", voiceRequestSchema, async (o, gateway) =>
  interpret(await gateway(), o)
)
