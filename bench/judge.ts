import { PRODUCTS } from "@/lib/catalog"

import { CATALOG, productsForRoom } from "./catalog"
import { briefOf } from "@/lib/options"
import { BRIEFS } from "./briefs"
import {
  CONTESTANTS,
  costOf,
  GATEWAY,
  JUDGES,
  pool,
  pricing,
  readJson,
  requireEnv,
  writeJson,
  type Run,
} from "./config"

export interface Judgment {
  brief: string
  judge: string
  ok: boolean
  error?: string
  order: string[]
  scores: Record<string, number>
  notes: Record<string, string>
  cost: number
  ms: number
}

const key = requireEnv("LLM_GATEWAY_API_KEY")
const prices = await pricing()
const runs = readJson<Run[]>("runs.json", []).filter((r) => r.ok && r.rep === 0)
const judgments = readJson<Judgment[]>("judgments.json", [])
const done = new Set(
  judgments.filter((j) => j.ok).map((j) => `${j.brief}|${j.judge}`)
)

function shuffled<T>(items: T[], seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const LETTERS = "ABCDEFGHIJKLMNOP"
const describe = (id: string) => {
  const p = PRODUCTS.get(id)!
  return `${p.name} (${p.category}; ${p.styles.join("/")}; $${p.price})`
}

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["scores"],
  properties: {
    scores: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["design", "score", "note"],
        properties: {
          design: { type: "string" },
          score: { type: "number" },
          note: { type: "string" },
        },
      },
    },
  },
}

const tasks = BRIEFS.flatMap((brief) =>
  JUDGES.map((judge) => ({ brief, judge }))
).filter((t) => !done.has(`${t.brief.id}|${t.judge.model}`))
console.log(`${tasks.length} judgments to go`)

await pool(tasks, 6, async ({ brief, judge }) => {
  const entries = shuffled(
    runs.filter((r) => r.brief === brief.id),
    `${brief.id}|${judge.model}`
  )
  const order = entries.map((r) => r.contestant)
  const designs = entries
    .map((r, i) => {
      const ids = r.design!.items.map((it) => it.productId)
      const total = ids.reduce((s, id) => s + PRODUCTS.get(id)!.price, 0)
      return `Design ${LETTERS[i]} (total $${total}):\n${ids.map((id) => `- ${describe(id)}`).join("\n")}`
    })
    .join("\n\n")
  const catalog = productsForRoom(brief.answers.room)
    .map(
      (p) =>
        `${p.name} | ${p.category} | ${p.styles.join("/")} | $${p.price} | ${p.description}`
    )
    .join("\n")
  const started = Date.now()
  let judgment: Judgment
  try {
    const res = await fetch(`${GATEWAY}/chat/completions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      signal: AbortSignal.timeout(300_000),
      body: JSON.stringify({
        model: judge.model,
        response_format: {
          type: "json_schema",
          json_schema: { name: "scores", strict: true, schema },
        },
        messages: [
          {
            role: "system",
            content:
              "You are a senior interior designer judging furniture selections for a room-planning app. Each design is a set of up to 6 pieces picked from a fixed catalog for one client brief. Judge only the furniture selection (palette and wording are not shown). Score every design independently on a 1-10 scale, decimals allowed: 9-10 a professional would ship it as is; 7-8 good with a minor miss; 5-6 usable but misses part of the brief or the style; 3-4 weak; 1-2 ignores the brief. Weigh: does it serve the stated use and notes, does it include what the room needs, is the style coherent with the brief, does spending match the budget tier, is every slot well used (no redundant or pointless pieces). Give a note of at most 20 words per design.",
          },
          {
            role: "user",
            content: `Client brief: ${briefOf(brief.answers)}\n\nFull catalog available for this room (name | category | styles | price | description):\n${catalog}\n\n${designs}\n\nReturn a score for every design (${LETTERS.slice(0, entries.length).split("").join(", ")}).`,
          },
        ],
      }),
    })
    const body = await res.json()
    if (!res.ok) throw new Error(body?.error?.message ?? res.statusText)
    const text: string = body.choices[0].message.content
    const parsed = JSON.parse(
      text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)
    ) as { scores: { design: string; score: number; note: string }[] }
    const scores: Record<string, number> = {}
    const notes: Record<string, string> = {}
    for (const s of parsed.scores) {
      const contestant =
        order[LETTERS.indexOf(s.design.trim().replace(/^Design\s+/i, ""))]
      if (!contestant) continue
      scores[contestant] = Math.max(1, Math.min(10, s.score))
      notes[contestant] = s.note
    }
    if (Object.keys(scores).length !== order.length)
      throw new Error(`Scored ${Object.keys(scores).length}/${order.length}`)
    judgment = {
      brief: brief.id,
      judge: judge.model,
      ok: true,
      order,
      scores,
      notes,
      cost: costOf(prices.get(judge.model), {
        input: body.usage?.prompt_tokens ?? 0,
        output: body.usage?.completion_tokens ?? 0,
      }),
      ms: Date.now() - started,
    }
  } catch (error) {
    judgment = {
      brief: brief.id,
      judge: judge.model,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      order,
      scores: {},
      notes: {},
      cost: 0,
      ms: Date.now() - started,
    }
  }
  const i = judgments.findIndex(
    (j) => j.brief === judgment.brief && j.judge === judgment.judge
  )
  if (i >= 0) judgments[i] = judgment
  else judgments.push(judgment)
  writeJson("judgments.json", judgments)
  console.log(
    `${judgment.ok ? "ok " : "ERR"} ${judge.label.padEnd(18)} ${brief.id.padEnd(26)} ${(judgment.ms / 1000).toFixed(1)}s $${judgment.cost.toFixed(4)}${judgment.error ? ` ${judgment.error.slice(0, 160)}` : ""}`
  )
})

const spent = judgments.reduce((s, j) => s + j.cost, 0)
console.log(
  `judging done, $${spent.toFixed(3)} total, ${CATALOG.length} products, ${CONTESTANTS.length} contestants`
)
