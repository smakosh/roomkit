import { productText } from "@/lib/catalog"

import { CATALOG } from "./catalog"
import { BRIEFS, REPEAT_BRIEFS } from "./briefs"
import {
  accessCookie,
  CONTESTANTS,
  costOf,
  GATEWAY,
  pool,
  pricing,
  readJson,
  requireEnv,
  writeJson,
  type Run,
} from "./config"

const BASE = process.env.BENCH_URL ?? "http://localhost:3107"
const BUDGET = Number(process.env.BENCH_BUDGET ?? 18)
const REPS = 3

const cookie = await accessCookie(
  BASE,
  requireEnv("BENCH_EMAIL"),
  requireEnv("BENCH_PASSWORD")
)
const key = requireEnv("LLM_GATEWAY_API_KEY")
const prices = await pricing()
const runs = readJson<Run[]>("runs.json", [])
const done = new Set(
  runs.filter((r) => r.ok).map((r) => `${r.contestant}|${r.brief}|${r.rep}`)
)
const kept = runs.filter((r) => r.ok)

const tasks = [0, 1, 2]
  .slice(0, REPS)
  .flatMap((rep) =>
    (rep === 0
      ? BRIEFS
      : BRIEFS.filter((b) => REPEAT_BRIEFS.includes(b.id))
    ).flatMap((brief) =>
      CONTESTANTS.map((contestant) => ({ contestant, brief, rep }))
    )
  )
  .filter((t) => !done.has(`${t.contestant.id}|${t.brief.id}|${t.rep}`))

let spent = kept.reduce((sum, r) => sum + r.cost, 0)
console.log(`${tasks.length} runs to go, $${spent.toFixed(3)} spent so far`)

async function design(mode: string, model: string, answers: unknown) {
  const started = Date.now()
  const res = await fetch(`${BASE}/api/design`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ mode, model, answers }),
    signal: AbortSignal.timeout(240_000),
  })
  const body = await res.json().catch(() => ({}))
  return { res, body, wallMs: Date.now() - started }
}

await pool(tasks, 6, async ({ contestant, brief, rep }) => {
  if (spent > BUDGET) return
  let attempt = 0
  let run: Run
  do {
    try {
      const { res, body, wallMs } = await design(
        contestant.mode,
        contestant.model,
        brief.answers
      )
      const cost = res.ok
        ? costOf(prices.get(contestant.model), body.engine?.usage)
        : 0
      run = {
        contestant: contestant.id,
        brief: brief.id,
        rep,
        ok: res.ok,
        status: res.status,
        error: res.ok ? undefined : String(body.error ?? res.statusText),
        design: res.ok ? body : undefined,
        wallMs,
        cost,
      }
    } catch (error) {
      run = {
        contestant: contestant.id,
        brief: brief.id,
        rep,
        ok: false,
        status: 0,
        error: error instanceof Error ? error.message : String(error),
        wallMs: 0,
        cost: 0,
      }
    }
  } while (!run.ok && ++attempt < 2)
  spent += run.cost
  const i = runs.findIndex(
    (r) =>
      r.contestant === run.contestant &&
      r.brief === run.brief &&
      r.rep === run.rep
  )
  if (i >= 0) runs[i] = run
  else runs.push(run)
  writeJson("runs.json", runs)
  console.log(
    `${run.ok ? "ok " : "ERR"} ${contestant.id.padEnd(15)} ${brief.id.padEnd(26)} r${rep} ${(run.design?.engine.ms ?? run.wallMs) / 1000}s $${run.cost.toFixed(4)} total $${spent.toFixed(3)}${run.error ? ` ${run.error.slice(0, 120)}` : ""}`
  )
})

const index: Record<string, { tokens: number; cost: number }> = {}
for (const c of CONTESTANTS.filter((c) => c.mode === "embedding")) {
  const res = await fetch(`${GATEWAY}/embeddings`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ model: c.model, input: CATALOG.map(productText) }),
  })
  const body = (await res.json()) as { usage?: { prompt_tokens?: number } }
  const tokens = body.usage?.prompt_tokens ?? 0
  index[c.id] = {
    tokens,
    cost: costOf(prices.get(c.model), { input: tokens, output: 0 }),
  }
}
writeJson("meta.json", {
  finishedAt: new Date().toISOString(),
  products: CATALOG.length,
  index,
  prices: Object.fromEntries(
    CONTESTANTS.map((c) => [c.model, prices.get(c.model)])
  ),
})
console.log(`done, $${spent.toFixed(3)} on designs`)
