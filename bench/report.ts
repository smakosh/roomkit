import fs from "node:fs"
import path from "node:path"

import { PRODUCTS } from "@/lib/catalog"

import { productsForRoom } from "./catalog"
import { roomLabel, styleLabel } from "@/lib/options"
import type { Product, RoomType } from "@/lib/types"
import { BRIEFS, REPEAT_BRIEFS, type Brief } from "./briefs"
import {
  CONTESTANTS,
  GROUPS,
  JUDGES,
  readJson,
  RESULTS,
  type Contestant,
  type Group,
  type Run,
} from "./config"
import type { Judgment } from "./judge"

const runs = readJson<Run[]>("runs.json", [])
const judgments = readJson<Judgment[]>("judgments.json", []).filter((j) => j.ok)
const firstPassErrors = readJson<{ contestant: string; error: string }[]>(
  "first-pass-errors.json",
  []
)
const meta = readJson<{
  finishedAt?: string
  index?: Record<string, { tokens: number; cost: number }>
  prices?: Record<string, { input: number; output: number }>
}>("meta.json", {})

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN
const quantile = (xs: number[], q: number) => {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]
}
const pearson = (a: number[], b: number[]) => {
  const ma = mean(a)
  const mb = mean(b)
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return num / Math.sqrt(da * db)
}
function bootstrap(values: number[], draws = 4000) {
  let h = 2166136261
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
  const means = Array.from({ length: draws }, () =>
    mean(values.map(() => values[Math.floor(rand() * values.length)]))
  ).sort((a, b) => a - b)
  return [
    means[Math.floor(draws * 0.025)],
    means[Math.floor(draws * 0.975)],
  ] as [number, number]
}
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const pct = (x: number) =>
  Number.isFinite(x) ? `${Math.round(x * 100)}%` : "–"
const money = (x: number) =>
  !Number.isFinite(x) || x <= 0
    ? "–"
    : `$${x.toFixed(Math.max(2, 1 - Math.floor(Math.log10(x))))}`
const SUPER = "⁰¹²³⁴⁵⁶⁷⁸⁹"
const power = (v: number) => {
  const e = Math.round(Math.log10(v))
  return `10${e < 0 ? "⁻" : ""}${String(Math.abs(e))
    .split("")
    .map((d) => SUPER[Number(d)])
    .join("")}`
}
const rankOf = (id: string) => byComposite.findIndex((s) => s.c.id === id) + 1
const secs = (ms: number) =>
  Number.isFinite(ms) ? `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s` : "–"

const products = (run: Run) =>
  (run.design?.items ?? []).map((i) => PRODUCTS.get(i.productId)!)

function briefHits(brief: Brief, items: Product[]) {
  const has = (token: string) =>
    token.startsWith("product:")
      ? items.some((p) => p.id === token.slice(8))
      : items.some((p) => p.category === token)
  const checks = [
    ...brief.expect.map((group) => ({
      label: group.map((t) => t.replace("product:", "")).join(" / "),
      kind: "needs" as const,
      pass: group.some(has),
    })),
    ...brief.avoid.map((t) => ({
      label: t,
      kind: "avoid" as const,
      pass: !has(t),
    })),
  ]
  return { checks, score: mean(checks.map((c) => (c.pass ? 1 : 0))) }
}

const styleFit = (brief: Brief, items: Product[]) =>
  mean(items.map((p) => (p.styles.includes(brief.answers.style) ? 1 : 0)))

const BUDGET_TARGET = { lean: 0, balanced: 0.5, splurge: 1 } as const
function budgetFit(brief: Brief, items: Product[]) {
  const pool = productsForRoom(brief.answers.room)
  const ranks = items.flatMap((p) => {
    const peers = pool
      .filter((q) => q.category === p.category)
      .map((q) => q.price)
    const min = Math.min(...peers)
    const max = Math.max(...peers)
    return max > min ? [(p.price - min) / (max - min)] : []
  })
  if (!ranks.length) return 1
  const target = BUDGET_TARGET[brief.answers.budget]
  return 1 - Math.abs(mean(ranks) - target) / Math.max(target, 1 - target)
}

const judgeMean = (briefId: string, contestant: string) =>
  mean(
    judgments
      .filter((j) => j.brief === briefId && contestant in j.scores)
      .map((j) => j.scores[contestant])
  )

const WEIGHTS = { judge: 0.5, brief: 0.2, style: 0.15, budget: 0.15 }

interface Row {
  c: Contestant
  brief: Brief
  run: Run
  items: Product[]
  judge: number
  hits: ReturnType<typeof briefHits>
  style: number
  budget: number
  composite: number
}

const rows: Row[] = runs
  .filter((r) => r.ok && r.rep === 0)
  .flatMap((run) => {
    const c = CONTESTANTS.find((x) => x.id === run.contestant)
    const brief = BRIEFS.find((b) => b.id === run.brief)
    if (!c || !brief) return []
    const items = products(run)
    const judge = judgeMean(brief.id, c.id)
    const hits = briefHits(brief, items)
    const style = styleFit(brief, items)
    const budget = budgetFit(brief, items)
    const composite =
      100 *
      (WEIGHTS.judge * ((Number.isFinite(judge) ? judge : 0) / 10) +
        WEIGHTS.brief * hits.score +
        WEIGHTS.style * style +
        WEIGHTS.budget * budget)
    return [{ c, brief, run, items, judge, hits, style, budget, composite }]
  })

const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a)
  const B = new Set(b)
  const inter = [...A].filter((x) => B.has(x)).length
  return inter / new Set([...A, ...B]).size
}

function consistency(c: Contestant) {
  const scores = REPEAT_BRIEFS.flatMap((briefId) => {
    const reps = runs
      .filter((r) => r.ok && r.contestant === c.id && r.brief === briefId)
      .map((r) => r.design!.items.map((i) => i.productId))
    const pairs: number[] = []
    for (let i = 0; i < reps.length; i++)
      for (let j = i + 1; j < reps.length; j++)
        pairs.push(jaccard(reps[i], reps[j]))
    return pairs
  })
  return mean(scores)
}

const stats = CONTESTANTS.map((c) => {
  const mine = rows.filter((r) => r.c.id === c.id)
  const all = runs.filter((r) => r.contestant === c.id)
  const ok = all.filter((r) => r.ok)
  const latencies = ok.map((r) => r.design!.engine.ms)
  return {
    c,
    n: mine.length,
    errors:
      all.filter((r) => !r.ok).length +
      firstPassErrors.filter((e) => e.contestant === c.id).length,
    judge: mean(mine.map((r) => r.judge).filter(Number.isFinite)),
    brief: mean(mine.map((r) => r.hits.score)),
    style: mean(mine.map((r) => r.style)),
    budget: mean(mine.map((r) => r.budget)),
    composite: mean(mine.map((r) => r.composite)),
    ci: bootstrap(mine.map((r) => r.composite)),
    cost: mean(ok.map((r) => r.cost)),
    p50: quantile(latencies, 0.5),
    p95: quantile(latencies, 0.95),
    guides: mean(ok.map((r) => r.design!.engine.guides?.length ?? 0)),
    items: mean(ok.map((r) => r.design!.items.length)),
    consistency: consistency(c),
    byJudge: Object.fromEntries(
      JUDGES.map((j) => [
        j.model,
        mean(
          judgments
            .filter((x) => x.judge === j.model && c.id in x.scores)
            .map((x) => x.scores[c.id])
        ),
      ])
    ),
    byRoom: Object.fromEntries(
      (["living", "bedroom", "kitchen", "bathroom"] as RoomType[]).map(
        (room) => [
          room,
          mean(
            mine
              .filter((r) => r.brief.answers.room === room)
              .map((r) => r.composite)
          ),
        ]
      )
    ) as Record<RoomType, number>,
  }
})

const groups = (Object.keys(GROUPS) as Group[]).map((g) => {
  const members = stats.filter((s) => s.c.group === g)
  const best = [...members].sort((a, b) => b.composite - a.composite)[0]
  return {
    g,
    members,
    best,
    composite: mean(members.map((s) => s.composite)),
    ci: bootstrap(
      BRIEFS.map((b) =>
        mean(
          rows
            .filter((r) => r.brief.id === b.id && r.c.group === g)
            .map((r) => r.composite)
        )
      ).filter(Number.isFinite)
    ),
    judge: mean(members.map((s) => s.judge)),
    brief: mean(members.map((s) => s.brief)),
    cost: mean(members.map((s) => s.cost)),
    p50: mean(members.map((s) => s.p50)),
    consistency: mean(members.map((s) => s.consistency)),
  }
})

const judgePairs = JUDGES.flatMap((a, i) =>
  JUDGES.slice(i + 1).map((b) => {
    const xs: number[] = []
    const ys: number[] = []
    for (const ja of judgments.filter((j) => j.judge === a.model)) {
      const jb = judgments.find(
        (j) => j.judge === b.model && j.brief === ja.brief
      )
      if (!jb) continue
      for (const k of Object.keys(ja.scores))
        if (k in jb.scores) {
          xs.push(ja.scores[k])
          ys.push(jb.scores[k])
        }
    }
    return { a: a.label, b: b.label, r: pearson(xs, ys), n: xs.length }
  })
)

const designSpend = runs.reduce((s, r) => s + r.cost, 0)
const judgeSpend = readJson<Judgment[]>("judgments.json", []).reduce(
  (s, j) => s + j.cost,
  0
)
const indexSpend = Object.values(meta.index ?? {}).reduce(
  (s, x) => s + x.cost,
  0
)

const byComposite = [...stats].sort((a, b) => b.composite - a.composite)
const groupsByComposite = [...groups].sort((a, b) => b.composite - a.composite)
const best = byComposite[0]
const topTier = byComposite.filter((s) => s.ci[1] >= best.ci[0])
const bestOf = (g: Group) => byComposite.find((s) => s.c.group === g)!
const range = (ci: [number, number]) =>
  `${ci[0].toFixed(1)}–${ci[1].toFixed(1)}`
const times = (a: number, b: number) =>
  `${Math.round(a / b).toLocaleString("en-US")}×`

function scatter(
  xKey: "cost" | "p50",
  title: string,
  xLabel: string,
  fmt: (v: number) => string
) {
  const W = 560
  const H = 400
  const m = { l: 48, r: 16, t: 16, b: 44 }
  const pts = stats.filter((s) => Number.isFinite(s[xKey]) && s[xKey] > 0)
  const lows = pts.map((s) => s.ci[0])
  const highs = pts.map((s) => s.ci[1])
  const xs = pts.map((s) => Math.log10(s[xKey]))
  const x0 = Math.floor(Math.min(...xs))
  const x1 = Math.ceil(Math.max(...xs))
  const y0 = Math.floor(Math.min(...lows) / 5) * 5
  const y1 = Math.ceil(Math.max(...highs) / 5) * 5
  const sx = (v: number) =>
    m.l + ((Math.log10(v) - x0) / (x1 - x0 || 1)) * (W - m.l - m.r)
  const sy = (v: number) => H - m.b - ((v - y0) / (y1 - y0)) * (H - m.t - m.b)
  const ticks = Array.from({ length: x1 - x0 + 1 }, (_, i) => 10 ** (x0 + i))
  const yTicks = Array.from(
    { length: Math.floor((y1 - y0) / 5) + 1 },
    (_, i) => y0 + i * 5
  ).filter((_, i, a) => a.length < 9 || i % 2 === 0)
  return `<figure class="chart"><figcaption>${title}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
${yTicks.map((t) => `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(t)}" y2="${sy(t)}" class="grid"/><text x="${m.l - 8}" y="${sy(t) + 4}" class="tick" text-anchor="end">${t}</text>`).join("")}
${ticks.map((t) => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${m.t}" y2="${H - m.b}" class="grid"/><text x="${sx(t)}" y="${H - m.b + 16}" class="tick" text-anchor="middle">${fmt(t)}</text>`).join("")}
<text x="${(W + m.l) / 2}" y="${H - 6}" class="axis" text-anchor="middle">${xLabel}</text>
<text x="12" y="${(H - m.b) / 2}" class="axis" text-anchor="middle" transform="rotate(-90 12 ${(H - m.b) / 2})">Composite score</text>
${pts
  .map((s) => {
    const x = sx(s[xKey])
    const y = sy(s.composite)
    return `<g><line x1="${x}" x2="${x}" y1="${sy(s.ci[0])}" y2="${sy(s.ci[1])}" stroke="${GROUPS[s.c.group].color}" stroke-width="2" opacity=".35"/><circle cx="${x}" cy="${y}" r="9" fill="${GROUPS[s.c.group].color}" stroke="#fffaf2" stroke-width="1.5"><title>${esc(s.c.label)}: ${s.composite.toFixed(1)}</title></circle><text x="${x}" y="${y + 3.5}" class="pt" text-anchor="middle">${rankOf(s.c.id)}</text></g>`
  })
  .join("")}
</svg></figure>`
}

function bar(value: number, max: number, color: string) {
  const w = Number.isFinite(value) ? Math.max(0, Math.min(1, value / max)) : 0
  return `<span class="bar"><span style="width:${(w * 100).toFixed(1)}%;background:${color}"></span></span>`
}

const heat = (v: number) => {
  if (!Number.isFinite(v)) return "transparent"
  const t = Math.max(0, Math.min(1, (v - 50) / 45))
  const a = [236, 225, 208]
  const b = [93, 122, 90]
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`
}

const chip = (g: Group) =>
  `<span class="chip" style="--c:${GROUPS[g].color}">${GROUPS[g].label}</span>`

const verdict = (() => {
  const [first, second] = groupsByComposite
  const tied = first.ci[0] <= second.ci[1]
  const decision = bestOf("decision")
  const embedding = bestOf("embedding")
  const llms = topTier.filter((s) => s.c.mode === "llm")
  const value = [...llms].sort((a, b) => a.cost - b.cost)[0]
  const fast = [...llms].sort((a, b) => a.p50 - b.p50)[0]
  const avoids = (g: Group) => {
    const mine = rows.filter((r) => r.c.group === g)
    const checks = mine.flatMap((r) =>
      r.hits.checks.filter((c) => c.kind === "avoid")
    )
    return {
      broken: checks.filter((c) => !c.pass).length,
      total: checks.length,
    }
  }
  const embedAvoid = avoids("embedding")
  const llmAvoid = [avoids("flagship"), avoids("cheap")].reduce((a, b) => ({
    broken: a.broken + b.broken,
    total: a.total + b.total,
  }))
  const lines = [
    tied
      ? `<strong>${GROUPS[first.g].label} and ${GROUPS[second.g].label} tie on quality.</strong> ${first.composite.toFixed(1)} vs ${second.composite.toFixed(1)}, with overlapping 95% intervals (${range(first.ci)} and ${range(second.ci)}).`
      : `<strong>${GROUPS[first.g].label} win on quality</strong> with ${first.composite.toFixed(1)} (${range(first.ci)}), clear of ${GROUPS[second.g].label} at ${second.composite.toFixed(1)}.`,
    `<strong>${topTier.length} models are statistically tied with the leader</strong>, ${esc(best.c.label)}: ${topTier.map((s) => esc(s.c.label)).join(", ")}.`,
    `<strong>Best-value LLM in that tier: ${esc(value.c.label)}</strong> at ${money(value.cost)} per design, ${times(best.cost, value.cost)} cheaper than ${esc(best.c.label)}. <strong>Fastest LLM in that tier: ${esc(fast.c.label)}</strong> at ${secs(fast.p50)} median.`,
    `<strong>Decision models are the instant option.</strong> ${esc(decision.c.label)} scores ${decision.composite.toFixed(1)}, ${(best.composite - decision.composite).toFixed(1)} points under the leader, but answers in ${secs(decision.p50)} for ${money(decision.cost)}: ${times(fast.p50, decision.p50)} faster than ${esc(fast.c.label)}, and the same room every time.`,
    `<strong>Embeddings trail.</strong> ${esc(embedding.c.label)} scores ${embedding.composite.toFixed(1)}. Similarity search can't follow negatives: embeddings broke ${embedAvoid.broken} of ${embedAvoid.total} "avoid" rules (such as a TV in the no-TV room), LLMs broke ${llmAvoid.broken} of ${llmAvoid.total}.`,
  ]
  return lines.map((l) => `<li>${l}</li>`).join("")
})()

const groupCards = groupsByComposite
  .map(
    (g, i) => `<article class="card group" style="--c:${GROUPS[g.g].color}">
  <div class="rank">#${i + 1}</div>
  <h3>${GROUPS[g.g].label}</h3>
  <div class="big">${g.composite.toFixed(1)}</div>
  <div class="muted">composite / 100</div>
  <dl>
    <dt>95% CI</dt><dd>${range(g.ci)}</dd>
    <dt>Judges</dt><dd>${g.judge.toFixed(2)}/10</dd>
    <dt>Brief checks</dt><dd>${pct(g.brief)}</dd>
    <dt>Cost / design</dt><dd>${money(g.cost)}</dd>
    <dt>Median latency</dt><dd>${secs(g.p50)}</dd>
    <dt>Consistency</dt><dd>${pct(g.consistency)}</dd>
    <dt>Best member</dt><dd>${esc(g.best.c.label)}</dd>
  </dl>
</article>`
  )
  .join("")

const table = `<table class="models">
<thead><tr><th>#</th><th>Model</th><th>Category</th><th>Composite</th><th>Judges /10</th><th>Brief checks</th><th>Style fit</th><th>Budget fit</th><th>Cost / design</th><th>p50</th><th>p95</th><th>Consistency</th><th>Guides read</th><th>Errors</th></tr></thead>
<tbody>${byComposite
  .map(
    (
      s,
      i
    ) => `<tr><td class="num">${i + 1}</td><td><strong>${esc(s.c.label)}</strong><div class="muted mono">${s.c.model}</div></td><td>${chip(s.c.group)}</td>
<td class="num">${s.composite.toFixed(1)}<div class="muted">${range(s.ci)}</div>${bar(s.composite, 100, GROUPS[s.c.group].color)}</td>
<td class="num">${s.judge.toFixed(2)}${bar(s.judge, 10, GROUPS[s.c.group].color)}</td>
<td class="num">${pct(s.brief)}</td><td class="num">${pct(s.style)}</td><td class="num">${pct(s.budget)}</td>
<td class="num">${money(s.cost)}</td><td class="num">${secs(s.p50)}</td><td class="num">${secs(s.p95)}</td><td class="num">${pct(s.consistency)}</td><td class="num">${s.c.mode === "embedding" ? "–" : s.guides.toFixed(1)}</td><td class="num">${s.errors}</td></tr>`
  )
  .join("")}</tbody></table>`

const rooms = ["living", "bedroom", "kitchen", "bathroom"] as RoomType[]
const heatmap = `<table class="heat"><thead><tr><th>Model</th>${rooms.map((r) => `<th>${roomLabel(r)}</th>`).join("")}</tr></thead><tbody>${byComposite
  .map(
    (s) =>
      `<tr><td>${esc(s.c.label)}</td>${rooms.map((r) => `<td style="background:${heat(s.byRoom[r])}" class="num">${Number.isFinite(s.byRoom[r]) ? s.byRoom[r].toFixed(0) : "–"}</td>`).join("")}</tr>`
  )
  .join("")}</tbody></table>`

const judgeTable = `<table class="judges"><thead><tr><th>Model</th>${JUDGES.map((j) => `<th>${j.label}</th>`).join("")}</tr></thead><tbody>${byComposite
  .map(
    (s) =>
      `<tr><td>${esc(s.c.label)}</td>${JUDGES.map((j) => `<td class="num">${Number.isFinite(s.byJudge[j.model]) ? s.byJudge[j.model].toFixed(2) : "–"}</td>`).join("")}</tr>`
  )
  .join("")}</tbody></table>
<p class="muted">Judge agreement (Pearson r over every brief × model score): ${judgePairs.map((p) => `${p.a} vs ${p.b} <strong>${Number.isFinite(p.r) ? p.r.toFixed(2) : "–"}</strong>`).join(" · ")}</p>`

const details = BRIEFS.map((brief) => {
  const mine = rows
    .filter((r) => r.brief.id === brief.id)
    .sort((a, b) => b.composite - a.composite)
  const a = brief.answers
  return `<details><summary><span class="mono">${brief.id}</span><span>${roomLabel(a.room)} · ${styleLabel(a.style)} · ${a.budget} · ${esc(a.focus)}</span><span class="muted">best: ${mine[0] ? esc(mine[0].c.label) : "–"}</span></summary>
<p class="brief">“${esc(a.focus)}” · ${esc(a.notes ?? "")} · checks: ${brief.expect
    .map((g) => `needs ${g.map((t) => t.replace("product:", "")).join(" or ")}`)
    .concat(brief.avoid.map((t) => `avoid ${t}`))
    .join(", ")}</p>
<table class="picks"><thead><tr><th>Model</th><th>Picks</th><th>Checks</th><th>Judges</th><th>Composite</th></tr></thead><tbody>
${mine
  .map((r) => {
    const notes = judgments
      .filter((j) => j.brief === brief.id && r.c.id in j.notes)
      .map(
        (j) =>
          `${JUDGES.find((x) => x.model === j.judge)?.label}: ${j.notes[r.c.id]}`
      )
      .join("\n")
    return `<tr><td><strong>${esc(r.c.label)}</strong><div>${chip(r.c.group)}</div></td><td>${r.items.map((p) => `<span class="pick${p.styles.includes(a.style) ? "" : " off"}" title="${esc(`${p.category} · ${p.styles.join("/")} · $${p.price}`)}">${esc(p.name)}</span>`).join("")}</td><td>${r.hits.checks.map((c) => `<span class="check ${c.pass ? "pass" : "fail"}">${c.kind === "avoid" ? "no " : ""}${esc(c.label)}</span>`).join("")}</td><td class="num" title="${esc(notes)}">${Number.isFinite(r.judge) ? r.judge.toFixed(1) : "–"}</td><td class="num">${r.composite.toFixed(1)}</td></tr>`
  })
  .join("")}
</tbody></table></details>`
}).join("")

const priceRows = CONTESTANTS.map((c) => {
  const p = meta.prices?.[c.model]
  const index = meta.index?.[c.id]
  return `<tr><td>${esc(c.label)}</td><td class="mono">${c.model}</td><td>${chip(c.group)}</td><td class="num">${p ? `$${(p.input * 1e6).toFixed(3)}` : "–"}</td><td class="num">${p ? `$${(p.output * 1e6).toFixed(3)}` : "–"}</td><td class="num">${index ? `${index.tokens.toLocaleString("en-US")} tok · ${money(index.cost)}` : "–"}</td></tr>`
}).join("")

const totalRuns = runs.length
const okRuns = runs.filter((r) => r.ok).length

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Roomkit model benchmark</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600&family=Instrument+Serif&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#f4efe6;--paper:#fffaf2;--ink:#2a211b;--muted:#7a6d62;--line:#e4dccf;--accent:#9a4a2b}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 "Hanken Grotesk",system-ui,sans-serif}
main{max-width:1320px;margin:0 auto;padding:56px 24px 96px}
h1,h2,h3{font-family:"Instrument Serif",serif;font-weight:400;letter-spacing:-.01em;margin:0}
h1{font-size:clamp(44px,7vw,84px);line-height:.95}h2{font-size:40px;margin:72px 0 8px}h3{font-size:26px}
.eyebrow,.mono,.tick,.axis,.pt,th{font-family:"JetBrains Mono",monospace}.eyebrow{font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.lede{max-width:760px;font-size:18px;color:#4a3f36;margin:20px 0 0}.muted{color:var(--muted);font-size:13px}.mono{font-size:12px}
.verdict{margin:32px 0 0;padding:24px 28px;background:var(--paper);border:1px solid var(--line);border-radius:18px;max-width:880px}.verdict ul{margin:8px 0 0;padding-left:20px}.verdict li{margin:6px 0}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:28px}.stat{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 16px}.stat b{display:block;font:400 34px/1 "Instrument Serif",serif}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px;margin-top:20px}.card{background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:20px 22px;position:relative}
.group{border-top:6px solid var(--c)}.rank{position:absolute;right:18px;top:16px;font:500 13px "JetBrains Mono",monospace;color:var(--muted)}.big{font:400 64px/1 "Instrument Serif",serif;margin-top:10px;color:var(--c)}
dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:16px 0 0;font-size:14px}dt{color:var(--muted)}dd{margin:0;text-align:right;font-family:"JetBrains Mono",monospace;font-size:13px}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px;margin-top:20px}.chart{margin:0;background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:18px}.chart figcaption{font:400 22px "Instrument Serif",serif;margin-bottom:6px}
svg{width:100%;height:auto}.grid{stroke:var(--line)}.tick{font-size:10px;fill:var(--muted)}.axis{font-size:10px;fill:var(--muted);letter-spacing:.08em;text-transform:uppercase}.pt{font-size:9.5px;font-weight:500;fill:#fff}
.key{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 16px;margin:14px 0 0;padding:0;list-style:none;counter-reset:k}.key li{counter-increment:k;display:flex;align-items:center;gap:8px;font-size:13px}.key li:before{content:counter(k);display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--c);color:#fff;font:500 10px "JetBrains Mono",monospace}
.group dd:last-child{font-family:inherit;font-size:14px}
.legend{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.chip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--c) 14%,transparent);color:var(--c);white-space:nowrap}.chip:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--c)}
.scroll{overflow-x:auto;margin-top:16px;background:var(--paper);border:1px solid var(--line);border-radius:18px}
table{border-collapse:collapse;width:100%}th{font-size:10.5px;font-weight:500;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);text-align:left;padding:12px 10px;border-bottom:1px solid var(--line);white-space:nowrap}td{padding:10px;border-bottom:1px solid var(--line);vertical-align:top}tr:last-child td{border-bottom:0}
.num{font-family:"JetBrains Mono",monospace;font-size:13px;white-space:nowrap}.bar{display:block;height:5px;border-radius:3px;background:var(--line);margin-top:5px;min-width:70px}.bar span{display:block;height:100%;border-radius:3px}
.models td:nth-child(2){min-width:210px}.models td:nth-child(2) strong,.models .mono{white-space:nowrap}
.heat td{text-align:center}.heat td:first-child,.judges td:first-child{text-align:left}
details{background:var(--paper);border:1px solid var(--line);border-radius:14px;margin-top:10px}summary{cursor:pointer;display:grid;grid-template-columns:240px 1fr auto;gap:12px;padding:14px 18px;align-items:center}details[open] summary{border-bottom:1px solid var(--line)}
.brief{padding:0 18px;color:#4a3f36}.picks{margin-bottom:6px}.pick{display:inline-block;font-size:12px;padding:2px 8px;margin:2px 4px 2px 0;border-radius:6px;background:#efe6d8}.pick.off{background:transparent;border:1px dashed #cdbfab;color:var(--muted)}
.check{display:inline-block;font-size:11px;padding:1px 7px;margin:2px 4px 2px 0;border-radius:999px;font-family:"JetBrains Mono",monospace}.pass{background:#e2ead9;color:#3f5a3c}.fail{background:#f3dcd2;color:#8a3a22}
.method{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;margin-top:16px}.method .card p{margin:8px 0 0}code{font-family:"JetBrains Mono",monospace;font-size:12.5px;background:#efe6d8;padding:1px 5px;border-radius:4px}
@media(max-width:720px){summary{grid-template-columns:1fr}.charts{grid-template-columns:1fr}h2{font-size:32px}}
</style></head><body><main>
<p class="eyebrow">Roomkit · model benchmark · ${new Date(meta.finishedAt ?? Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
<h1>Which kind of model should pick the furniture?</h1>
<p class="lede">${CONTESTANTS.length} models in four categories each designed the same ${BRIEFS.length} rooms through the real <code>/api/design</code> route. A blind panel of ${JUDGES.length} judge models scored every design, alongside automatic checks for brief fit, style, budget, cost, speed and repeatability.</p>
<section class="verdict"><p class="eyebrow">Verdict</p><ul>${verdict}</ul></section>
<div class="stats">
<div class="stat"><b>${okRuns}</b><span class="muted">designs (${firstPassErrors.length} retried after a first-pass error, ${totalRuns - okRuns} still failing)</span></div>
<div class="stat"><b>${BRIEFS.length}</b><span class="muted">client briefs, 6 per room</span></div>
<div class="stat"><b>${judgments.length}</b><span class="muted">blind judge panels</span></div>
<div class="stat"><b>$${(designSpend + judgeSpend + indexSpend).toFixed(2)}</b><span class="muted">total spend ($${designSpend.toFixed(2)} designs, $${judgeSpend.toFixed(2)} judging)</span></div>
</div>

<h2>By category</h2><p class="muted">Category score is the mean of its members. Composite = ${WEIGHTS.judge * 100}% judges + ${WEIGHTS.brief * 100}% brief checks + ${WEIGHTS.style * 100}% style fit + ${WEIGHTS.budget * 100}% budget fit.</p>
<div class="cards">${groupCards}</div>

<h2>Quality against cost and speed</h2>
<div class="charts">${scatter("cost", "Composite vs cost per design", "Cost per design, USD (log)", (v) => (v >= 0.01 ? `$${v}` : `$${power(v)}`))}${scatter("p50", "Composite vs median latency", "Median latency (log)", (v) => `${v >= 1000 ? v / 1000 + "s" : v + "ms"}`)}</div>
<ol class="key">${byComposite.map((s) => `<li style="--c:${GROUPS[s.c.group].color}">${esc(s.c.label)}</li>`).join("")}</ol>
<div class="legend">${(Object.keys(GROUPS) as Group[]).map(chip).join("")}</div>

<h2>Every model</h2>
<div class="scroll">${table}</div>
<p class="muted">Brief checks: share of the brief's must-haves present and must-avoids absent. Style fit: share of picked pieces tagged with the brief's style. Budget fit: how close the picks sit to the cheap, middle or premium end of each category for lean, balanced or splurge briefs. Consistency: average overlap (Jaccard) between 3 runs of the same brief on ${REPEAT_BRIEFS.length} briefs. Cost uses list prices × reported tokens; cached catalog embeddings for embedding models are a one-time cost listed below.</p>

<h2>By room</h2><div class="scroll">${heatmap}</div>

<h2>Judge panel</h2><p class="muted">Each judge saw all designs for a brief at once, shuffled and anonymised, with the room's full catalog for reference. Palette and wording were hidden so only the furniture choice counts.</p><div class="scroll">${judgeTable}</div>

<h2>Every brief</h2><p class="muted">Dashed picks are off-style for the brief. Hover a judge score for the judges' notes.</p>${details}

<h2>Method</h2>
<div class="method">
<div class="card"><h3>Engines</h3><p><b>LLMs</b> get the brief and a list of room categories, fetch markdown guides for the categories they want with a <code>readCategoryGuide</code> tool, then return a structured room. <b>Embeddings</b> embed the brief as three facets and rank products by cosine similarity. <b>Decision models</b> answer a yes/no question per category and a pick-one question per category, both written from the same guides, in one <code>/v1/decisions</code> call. All engines share the same rule pass (essentials, host pieces, one per category).</p></div>
<div class="card"><h3>Caveats</h3><p>The judges come from the same families as some contestants (OpenAI, Anthropic, Google); using three and averaging limits self-preference but does not remove it. Embeddings and decision models do not write titles or palettes, which this benchmark does not score. Latency was measured with 6 requests in flight. Errors count failures on the first pass; DeepSeek V4.1 Flash started rejecting forced tool calls in thinking mode mid-run, so the app now retries the guide step with an optional tool call, and those runs were redone. One run per brief, plus 3 runs on ${REPEAT_BRIEFS.length} briefs for consistency.</p></div>
<div class="card"><h3>Reproduce</h3><p>Start the app, create an account, add your LLM Gateway key to it and export <code>BENCH_EMAIL</code>, <code>BENCH_PASSWORD</code> and <code>LLM_GATEWAY_API_KEY</code>, then run <code>npm run bench:run</code>, <code>npm run bench:judge</code>, <code>npm run bench:report</code>. Raw data lives in <code>bench/results/</code>.</p></div>
</div>
<div class="scroll"><table><thead><tr><th>Model</th><th>Id</th><th>Category</th><th>Input / 1M</th><th>Output / 1M</th><th>One-time catalog index</th></tr></thead><tbody>${priceRows}</tbody></table></div>
</main></body></html>`

const out = path.join(path.dirname(RESULTS), "report.html")
fs.writeFileSync(out, html)
console.log(`wrote ${out}`)
console.log(
  byComposite
    .map(
      (s) =>
        `${s.c.label.padEnd(26)} comp ${s.composite.toFixed(1)} judge ${s.judge.toFixed(2)} brief ${pct(s.brief)} style ${pct(s.style)} budget ${pct(s.budget)} ${money(s.cost)} p50 ${secs(s.p50)} cons ${pct(s.consistency)} err ${s.errors}`
    )
    .join("\n")
)
