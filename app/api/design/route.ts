import { designRequestSchema } from "@/lib/schemas"
import { hasAccess, unauthorized } from "@/lib/server/access"
import { assertKey } from "@/lib/server/gateway"
import {
  recommendWithDecisions,
  recommendWithEmbeddings,
  recommendWithLLM,
} from "@/lib/server/recommend"

export const maxDuration = 120

export async function POST(req: Request) {
  if (!(await hasAccess())) return unauthorized()
  const parsed = designRequestSchema.safeParse(
    await req.json().catch(() => null)
  )
  if (!parsed.success)
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 }
    )
  try {
    assertKey()
    const { mode, model, answers } = parsed.data
    const recommend = {
      embedding: recommendWithEmbeddings,
      llm: recommendWithLLM,
      decision: recommendWithDecisions,
    }[mode]
    const design = await recommend(answers, model)
    return Response.json(design)
  } catch (error) {
    console.error("[design]", error)
    return Response.json(
      { error: error instanceof Error ? error.message : "Generation failed" },
      { status: 502 }
    )
  }
}
