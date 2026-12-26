import { existsSync, readFileSync } from "node:fs"

const URL_BASE =
  process.env.LLM_GATEWAY_BASE_URL ?? "https://api.llmgateway.io/v1"

function key() {
  if (process.env.LLM_GATEWAY_API_KEY) return process.env.LLM_GATEWAY_API_KEY
  if (existsSync(".dev.vars")) process.loadEnvFile(".dev.vars")
  if (!process.env.LLM_GATEWAY_API_KEY)
    throw new Error("Set LLM_GATEWAY_API_KEY or put it in .dev.vars")
  return process.env.LLM_GATEWAY_API_KEY
}

export interface Tally {
  calls: number
  input: number
  output: number
  cost: number
}

export const tally: Record<string, Tally> = {}

export type Piece =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }

export const picture = (file: string): Piece => ({
  type: "image_url",
  image_url: {
    url: `data:image/${file.endsWith(".png") ? "png" : "jpeg"};base64,${readFileSync(file).toString("base64")}`,
  },
})

export async function ask(
  model: string,
  system: string,
  content: Piece[],
  options: { tokens?: number; effort?: string } = {}
): Promise<string> {
  let wait = 2000
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${URL_BASE}/chat/completions`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${key()}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: options.tokens ?? 3000,
          ...(options.effort ? { reasoning_effort: options.effort } : {}),
          messages: [
            { role: "system", content: system },
            { role: "user", content },
          ],
        }),
        signal: AbortSignal.timeout(180_000),
      })
      const text = await res.text()
      if (!res.ok) {
        if (res.status === 402 || res.status === 401 || res.status === 403)
          throw Object.assign(
            new Error(`${res.status} ${text.slice(0, 300)}`),
            {
              fatal: true,
            }
          )
        throw new Error(`${res.status} ${text.slice(0, 300)}`)
      }
      const body = JSON.parse(text)
      const t = (tally[model] ??= { calls: 0, input: 0, output: 0, cost: 0 })
      t.calls++
      t.input += body.usage?.prompt_tokens ?? 0
      t.output += body.usage?.completion_tokens ?? 0
      t.cost += Number(body.usage?.cost ?? body.usage?.cost_usd_total ?? 0)
      const out = body.choices?.[0]?.message?.content
      if (typeof out !== "string" || !out.trim())
        throw new Error(
          `empty answer (${body.choices?.[0]?.finish_reason ?? "?"}, ${body.usage?.completion_tokens ?? 0} tokens)`
        )
      return out
    } catch (e) {
      if ((e as { fatal?: boolean }).fatal || attempt >= 4) throw e
      await new Promise((r) => setTimeout(r, wait + Math.random() * 1000))
      wait *= 2
    }
  }
}

export function json<T>(text: string): T {
  const from = text.search(/[[{]/)
  const open = text[from]
  const to = text.lastIndexOf(open === "[" ? "]" : "}")
  if (from < 0 || to < 0) throw new Error(`no JSON in: ${text.slice(0, 120)}`)
  return JSON.parse(text.slice(from, to + 1).replace(/,\s*([}\]])/g, "$1")) as T
}

export async function pool<T>(
  items: T[],
  size: number,
  work: (item: T, index: number) => Promise<void>,
  every = 100
) {
  const queue = items.map((item, index) => ({ item, index }))
  let done = 0
  const started = Date.now()
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await work(next.item, next.index)
        if (++done % every === 0) {
          const spent = Object.values(tally).reduce((s, t) => s + t.cost, 0)
          console.log(
            `${done}/${items.length} · ${((Date.now() - started) / 1000).toFixed(0)}s · $${spent.toFixed(2)}`
          )
        }
      }
    })
  )
}
