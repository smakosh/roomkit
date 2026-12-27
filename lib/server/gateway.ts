import "server-only"

import { createLLMGateway } from "@llmgateway/ai-sdk-provider"
import {
  createOpenAICompatible,
  OpenAICompatibleEmbeddingModel,
} from "@ai-sdk/openai-compatible"
import { APICallError, RetryError } from "ai"
import { z } from "zod"

const baseURL =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"

class GatewayError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

export const missingKey = () =>
  new GatewayError(428, "Add your LLM Gateway key first, under Account.")

const ADVICE: Record<number, string> = {
  401: "LLM Gateway refused your key. Put in a working one, under Account.",
  402: "Your LLM Gateway credits are used up. Top up at llmgateway.io, then try again.",
  429: "LLM Gateway is slowing your key down. Wait a moment, then try again.",
}

const statusOf = (e: unknown): number | undefined =>
  RetryError.isInstance(e)
    ? statusOf(e.lastError)
    : APICallError.isInstance(e)
      ? e.statusCode
      : e instanceof GatewayError
        ? e.status
        : undefined

export function explain(error: unknown) {
  if (error instanceof Error && error.name === "TimeoutError")
    return {
      status: 504,
      message: "LLM Gateway took too long to answer. Try again.",
    }
  const status = statusOf(error) ?? 0
  const advice = ADVICE[status]
  return {
    status: advice || status === 428 ? status : 502,
    message:
      advice ??
      (error instanceof Error && !(error instanceof z.ZodError)
        ? error.message
        : "The answer from LLM Gateway couldn’t be read. Try again."),
  }
}

export function gatewayFor(apiKey: string) {
  const authorization = `Bearer ${apiKey}`
  const native = createLLMGateway({ apiKey, baseURL })
  const compatible = createOpenAICompatible({
    name: "llmgateway",
    baseURL,
    apiKey,
    supportsStructuredOutputs: true,
  })
  return {
    image: (id: string) => native.image(id),
    chat: (id: string) => compatible.chatModel(id),
    embedding: (id: string) =>
      new OpenAICompatibleEmbeddingModel(id, {
        provider: "llmgateway.embedding",
        url: ({ path }) => `${baseURL}${path}`,
        headers: () => ({ Authorization: authorization }),
        maxEmbeddingsPerCall: 100,
      }),
    async post(path: string, body: unknown): Promise<unknown> {
      const res = await fetch(`${baseURL}${path}`, {
        method: "POST",
        headers: { authorization, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(55_000),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok)
        throw new GatewayError(
          res.status,
          data?.error?.message ?? `LLM Gateway answered ${res.status}`
        )
      return data
    },
  }
}

export type Gateway = ReturnType<typeof gatewayFor>

const keyInfo = z.object({
  data: z.object({
    usage: z.coerce.number().catch(0),
    limit: z.coerce.number().positive().nullable().catch(null),
  }),
})

export type KeyState =
  | { state: "ok"; used: number; limit: number | null }
  | { state: "refused" | "silent" }

export async function checkKey(apiKey: string): Promise<KeyState> {
  const res = await fetch(`${baseURL}/key`, {
    headers: { authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (res?.status === 401 || res?.status === 403) return { state: "refused" }
  const info = keyInfo.safeParse(res?.ok ? await res.json() : null)
  return info.success
    ? { state: "ok", used: info.data.data.usage, limit: info.data.data.limit }
    : { state: "silent" }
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

export const decide = async (
  gateway: Gateway,
  body: { model: string; input: string; questions: DecisionQuestion[] }
) => decisionResponse.parse(await gateway.post("/decisions", body))
