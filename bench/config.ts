import fs from "node:fs"
import path from "node:path"

import type { Design, EngineMode } from "@/lib/types"

export type Group = "flagship" | "cheap" | "embedding" | "decision"

export interface Contestant {
  id: string
  label: string
  group: Group
  mode: EngineMode
  model: string
}

export const GROUPS: Record<Group, { label: string; color: string }> = {
  flagship: { label: "Flagship LLMs", color: "#9a4a2b" },
  cheap: { label: "Cheap flash LLMs", color: "#c98a3a" },
  embedding: { label: "Embeddings", color: "#5d7a5a" },
  decision: { label: "Decision models", color: "#3f5f7f" },
}

export const CONTESTANTS: Contestant[] = [
  {
    id: "opus",
    label: "Claude Opus 5.5",
    group: "flagship",
    mode: "llm",
    model: "claude-opus-5-5",
  },
  {
    id: "fable",
    label: "Claude Fable 5.1",
    group: "flagship",
    mode: "llm",
    model: "claude-fable-5-1",
  },
  {
    id: "sol",
    label: "GPT-6.1 Sol",
    group: "flagship",
    mode: "llm",
    model: "gpt-6.1-sol",
  },
  {
    id: "gemini-flash",
    label: "Gemini 3.8 Flash",
    group: "cheap",
    mode: "llm",
    model: "gemini-3.8-flash",
  },
  {
    id: "glm-flash",
    label: "GLM-5.3 Flash",
    group: "cheap",
    mode: "llm",
    model: "glm-5.3-flash",
  },
  {
    id: "deepseek-flash",
    label: "DeepSeek V4.1 Flash",
    group: "cheap",
    mode: "llm",
    model: "deepseek-v4.1-flash",
  },
  {
    id: "te3-large",
    label: "OpenAI Embedding 3 Large",
    group: "embedding",
    mode: "embedding",
    model: "text-embedding-3-large",
  },
  {
    id: "gemini-embed",
    label: "Gemini Embedding 2",
    group: "embedding",
    mode: "embedding",
    model: "gemini-embedding-2",
  },
  {
    id: "luna",
    label: "GPT-6 Luna Decisions",
    group: "decision",
    mode: "decision",
    model: "gpt-6-luna-decisions",
  },
  {
    id: "jev",
    label: "Jev 1.13",
    group: "decision",
    mode: "decision",
    model: "jev-1.13.0",
  },
]

export const JUDGES = [
  { model: "gpt-5.5", label: "GPT-5.5" },
  { model: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { model: "gemini-3.1-pro-preview", label: "Gemini 3.1 Pro" },
]

export const GATEWAY =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"
export const RESULTS = path.join(process.cwd(), "bench", "results")

export interface Run {
  contestant: string
  brief: string
  rep: number
  ok: boolean
  status: number
  error?: string
  design?: Design
  wallMs: number
  cost: number
}

export interface Pricing {
  input: number
  output: number
}

export async function pricing() {
  const res = await fetch(`${GATEWAY}/models`)
  const { data } = (await res.json()) as {
    data: { id: string; pricing?: { prompt?: string; completion?: string } }[]
  }
  return new Map<string, Pricing>(
    data.map((m) => [
      m.id,
      {
        input: Number(m.pricing?.prompt ?? 0),
        output: Number(m.pricing?.completion ?? 0),
      },
    ])
  )
}

export const costOf = (
  p: Pricing | undefined,
  usage: { input: number; output: number } | undefined
) => (p && usage ? usage.input * p.input + usage.output * p.output : 0)

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(RESULTS, file), "utf8")) as T
  } catch {
    return fallback
  }
}

export function writeJson(file: string, value: unknown) {
  fs.mkdirSync(RESULTS, { recursive: true })
  fs.writeFileSync(path.join(RESULTS, file), JSON.stringify(value, null, 2))
}

export function requireEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}

export async function accessCookie(
  base: string,
  email: string,
  password: string
) {
  const res = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Bench sign-in failed (${res.status})`)
  const cookie = res.headers.get("set-cookie")
  if (!cookie) throw new Error("Bench sign-in returned no session cookie")
  return cookie
    .split(/,(?=[^;]+=)/)
    .map((c) => c.split(";")[0].trim())
    .join("; ")
}

export async function pool<T>(
  items: T[],
  size: number,
  work: (item: T) => Promise<void>
) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let item = queue.shift(); item; item = queue.shift())
        await work(item)
    })
  )
}
