import { designRequestSchema } from "@/lib/schemas"
import { getSession, unauthorized } from "@/lib/server/session"
import { assertKey } from "@/lib/server/gateway"
import { productsFor, recommendInstant } from "@/lib/server/ikea"
import {
  recommendWithDecisions,
  recommendWithEmbeddings,
  recommendWithLLM,
} from "@/lib/server/recommend"

export const maxDuration = 120

export async function POST(req: Request) {
  if (!(await getSession())) return unauthorized()
  const parsed = designRequestSchema.safeParse(
    await req.json().catch(() => null)
  )
  if (!parsed.success)
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 }
    )
  try {
    const { mode, model, answers } = parsed.data
    if (mode !== "instant") assertKey()
    const recommend = {
      instant: recommendInstant,
      embedding: recommendWithEmbeddings,
      llm: recommendWithLLM,
      decision: recommendWithDecisions,
    }[mode]
    const design = await recommend(answers, model)
    return Response.json({ ...design, products: productsFor(design.items) })
  } catch (error) {
    console.error("[design]", error)
    return Response.json(
      { error: error instanceof Error ? error.message : "Generation failed" },
      { status: 502 }
    )
  }
}
