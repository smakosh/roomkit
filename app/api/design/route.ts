import { designRequestSchema } from "@/lib/schemas"
import { aiRoute } from "@/lib/server/ai-route"
import { fitted } from "@/lib/server/fit"
import { productsFor, recommendInstant } from "@/lib/server/ikea"
import {
  recommendWithDecisions,
  recommendWithEmbeddings,
  recommendWithLLM,
} from "@/lib/server/recommend"

export const maxDuration = 120

const ENGINES = {
  embedding: recommendWithEmbeddings,
  llm: recommendWithLLM,
  decision: recommendWithDecisions,
}

export const POST = aiRoute(
  "design",
  designRequestSchema,
  async ({ mode, model, answers }, gateway) => {
    const design = fitted(
      answers,
      mode === "instant"
        ? await recommendInstant(answers, model)
        : await ENGINES[mode](await gateway(), answers, model)
    )
    return { ...design, products: productsFor(design.items) }
  }
)
