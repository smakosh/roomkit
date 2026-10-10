import "server-only"

import { createLLMGateway } from "@llmgateway/ai-sdk-provider"
import { createOpenAICompatible } from "@ai-sdk/openai-compatible"

const apiKey = process.env.LLM_GATEWAY_API_KEY
const baseURL =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"

export const llmgateway = createLLMGateway({ apiKey, baseURL })

const embeddingsProvider = createOpenAICompatible({
  name: "llmgateway",
  baseURL,
  apiKey,
})

export const embeddingModel = (id: string) =>
  embeddingsProvider.embeddingModel(id)

export function assertKey() {
  if (!apiKey)
    throw new Error("LLM_GATEWAY_API_KEY is not set. Add it to .env.local.")
}
