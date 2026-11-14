import "server-only"

import { createLLMGateway } from "@llmgateway/ai-sdk-provider"
import {
  createOpenAICompatible,
  OpenAICompatibleEmbeddingModel,
} from "@ai-sdk/openai-compatible"
import { z } from "zod"

const apiKey = process.env.LLM_GATEWAY_API_KEY
const baseURL =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"

export const llmgateway = createLLMGateway({ apiKey, baseURL })

const compatible = createOpenAICompatible({
  name: "llmgateway",
  baseURL,
  apiKey,
  supportsStructuredOutputs: true,
})

export const chatModel = (id: string) => compatible.chatModel(id)

export const embeddingModel = (id: string) =>
  new OpenAICompatibleEmbeddingModel(id, {
    provider: "llmgateway.embedding",
    url: ({ path }) => `${baseURL}${path}`,
    headers: () => ({ Authorization: `Bearer ${apiKey}` }),
    maxEmbeddingsPerCall: 100,
  })

export function assertKey() {
  if (!apiKey)
    throw new Error(
      "LLM_GATEWAY_API_KEY is not set. Add it to .dev.vars or .env.local."
    )
}

export type DecisionQuestion =
  | { type: "predicate"; name: string; instructions: string }
  | {
      type: "choice"
      name: string
      instructions: string
      choices: { value: string; description?: string }[]
    }

const decisionResponse = z.object({
  model: z.string(),
  answers: z.array(
    z.object({
      type: z.enum(["predicate", "choice", "score", "refusal"]),
      name: z.string().nullish(),
      probability: z.number().optional(),
      choice: z.union([z.string(), z.boolean()]).optional(),
      probabilities: z
        .array(
          z.object({
            value: z.union([z.string(), z.boolean(), z.number()]),
            probability: z.number(),
          })
        )
        .optional(),
      confidence: z.number().optional(),
    })
  ),
  usage: z
    .object({ input_tokens: z.number(), output_tokens: z.number() })
    .optional(),
})

export async function decide(
  model: string,
  input: string,
  questions: DecisionQuestion[]
) {
  const res = await fetch(`${baseURL}/decisions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ model, input, questions }),
  })
  const body = await res.json().catch(() => null)
  if (!res.ok)
    throw new Error(
      body?.error?.message ?? `Decision request failed (${res.status})`
    )
  return decisionResponse.parse(body)
}
