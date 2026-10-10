import "server-only"

import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { cosineSimilarity, embedMany, generateText, Output } from "ai"
import { z } from "zod"

import { CATALOG, productText, productsForRoom } from "@/lib/catalog"
import {
  briefOf,
  LIGHTING_OPTIONS,
  PALETTES,
  roomLabel,
  STYLE_OPTIONS,
  styleLabel,
} from "@/lib/options"
import {
  ESSENTIALS,
  MAX_ITEMS,
  MIN_ITEMS,
  REQUIRES,
  selectItems,
} from "@/lib/rules"
import type { Answers, Design, Palette, PickedItem, Product } from "@/lib/types"
import { embeddingModel, llmgateway } from "./gateway"

const CACHE_DIR = join(process.cwd(), ".cache", "embeddings")
const memory = new Map<string, Promise<Map<string, number[]>>>()

async function catalogEmbeddings(model: string) {
  const cached = memory.get(model)
  if (cached) return cached
  const job = (async () => {
    const file = join(CACHE_DIR, `${model}.json`)
    const texts = CATALOG.map(productText)
    try {
      const saved = JSON.parse(await readFile(file, "utf8")) as Record<
        string,
        { text: string; v: number[] }
      >
      if (CATALOG.every((p, i) => saved[p.id]?.text === texts[i]))
        return new Map(CATALOG.map((p) => [p.id, saved[p.id].v]))
    } catch {}
    const { embeddings } = await embedMany({
      model: embeddingModel(model),
      values: texts,
      maxParallelCalls: 4,
    })
    try {
      await mkdir(CACHE_DIR, { recursive: true })
      await writeFile(
        file,
        JSON.stringify(
          Object.fromEntries(
            CATALOG.map((p, i) => [p.id, { text: texts[i], v: embeddings[i] }])
          )
        )
      )
    } catch {}
    return new Map(CATALOG.map((p, i) => [p.id, embeddings[i]]))
  })()
  memory.set(model, job)
  job.catch(() => memory.delete(model))
  return job
}

const BUDGET_BIAS = { lean: -1, balanced: 0, splurge: 1 } as const

function priceBias(p: Product, pool: Product[], budget: Answers["budget"]) {
  const peers = pool
    .filter((q) => q.category === p.category)
    .map((q) => q.price)
  if (peers.length < 2) return 0
  const min = Math.min(...peers)
  const max = Math.max(...peers)
  const rank = max === min ? 0 : ((p.price - min) / (max - min)) * 2 - 1
  return rank * BUDGET_BIAS[budget] * 0.02
}

const FACET_WEIGHTS = { use: 0.45, style: 0.35, mood: 0.2 } as const
const FACET_LABEL = {
  use: "how you'll use the room",
  style: "your style",
  mood: "palette and mood",
} as const

function facetsOf(a: Answers) {
  const style = STYLE_OPTIONS.find((s) => s.value === a.style)!
  const lighting = LIGHTING_OPTIONS.find((l) => l.value === a.lighting)!
  const palette = PALETTES[a.palette] ?? PALETTES.oat
  return {
    use: `Furniture for ${a.focus} in a ${roomLabel(a.room).toLowerCase()}.${a.notes ? ` ${a.notes}` : ""}`,
    style: `${style.label} interior style: ${style.blurb.toLowerCase()}.`,
    mood: `${palette.label}: ${palette.blurb}. ${lighting.label}, ${lighting.blurb.toLowerCase()}. ${a.budget} budget.`,
  }
}

export async function recommendWithEmbeddings(
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = productsForRoom(answers.room)
  const facets = facetsOf(answers)
  const keys = Object.keys(facets) as (keyof typeof facets)[]
  const [vectors, query] = await Promise.all([
    catalogEmbeddings(model),
    embedMany({
      model: embeddingModel(model),
      values: keys.map((k) => facets[k]),
    }),
  ])
  const sims = pool.map((p) =>
    keys.map((_, i) =>
      cosineSimilarity(query.embeddings[i], vectors.get(p.id)!)
    )
  )
  const means = keys.map(
    (_, i) => sims.reduce((sum, row) => sum + row[i], 0) / sims.length
  )
  const scored = pool.map((p, row) => {
    const score =
      keys.reduce((sum, k, i) => sum + sims[row][i] * FACET_WEIGHTS[k], 0) +
      priceBias(p, pool, answers.budget) -
      (p.category === "decor" ? 0.03 : 0)
    const lift = keys.map((_, i) => sims[row][i] - means[i])
    const lead = keys[lift.indexOf(Math.max(...lift))]
    return { p, score, lead }
  })
  const chosen = selectItems(
    answers.room,
    [...scored].sort((x, y) => y.score - x.score)
  )
  const palette = PALETTES[answers.palette] ?? PALETTES.oat
  const items: PickedItem[] = chosen.map(({ p, score }) => {
    const lead = scored.find((s) => s.p === p)!.lead
    const first = p.description.split(". ")[0].replace(/\.$/, "")
    return {
      productId: p.id,
      score: Math.round(score * 1000) / 1000,
      reason: `${first}. Stands out on ${FACET_LABEL[lead]}.`,
    }
  })
  return {
    title: `${palette.label} ${styleLabel(answers.style)}`,
    summary: `Nearest-neighbour picks from ${pool.length} ${roomLabel(answers.room).toLowerCase()} pieces. Your brief is embedded as three facets (use, style, mood) and each product is ranked by weighted cosine similarity, then filtered so every piece fills a different role.`,
    palette: palette.colors,
    lighting: answers.lighting,
    items,
    engine: { mode: "embedding", model, ms: Date.now() - started },
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/

export async function recommendWithLLM(
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = productsForRoom(answers.room)
  const ids = pool.map((p) => p.id) as [string, ...string[]]
  const preset = PALETTES[answers.palette] ?? PALETTES.oat
  const hex = z.string().describe("6-digit hex color like #a1b2c3")
  const schema = z.object({
    title: z.string().describe("Evocative 2-4 word name for this room concept"),
    summary: z
      .string()
      .describe(
        "Two short sentences describing the concept and how it serves the brief"
      ),
    palette: z
      .object({
        wall: hex.describe("wall paint"),
        floor: hex.describe("floor finish"),
        wood: hex.describe("main furniture wood/finish"),
        fabric: hex.describe("main upholstery & textiles"),
        accent: hex.describe("accent textile color"),
        linen: hex.describe("bedding / light textiles"),
        trim: hex.describe("baseboards and window frames"),
      })
      .describe("Material colors used to tint the 3D furniture sprites"),
    items: z
      .array(
        z.object({
          productId: z.enum(ids),
          reason: z
            .string()
            .describe("One sentence on why this piece fits the brief"),
        })
      )
      .describe(
        `Between ${MIN_ITEMS} and ${MAX_ITEMS} products, each a different category`
      ),
  })
  const catalog = pool
    .map(
      (p) =>
        `${p.id} | ${p.name} | ${p.category} | ${p.styles.join("/")} | $${p.price} | ${p.description}${
          REQUIRES[p.category]
            ? ` | needs one of: ${REQUIRES[p.category]!.join(", ")}`
            : ""
        }`
    )
    .join("\n")
  const essentials = ESSENTIALS[answers.room]
    .map((g) => g.join(" or "))
    .join("; ")
  const { output } = await generateText({
    model: llmgateway(model),
    output: Output.object({ schema }),
    system:
      "You are an interior designer composing a room from a fixed catalog of 3D furniture sprites. Choose only from the catalog ids. Every item must be a different category. Respect 'needs' dependencies by also choosing a host item. Never pick both a bathtub and a shower. Prefer pieces whose styles match the brief, balance the budget, and pick a harmonious palette.",
    prompt: `Brief: ${briefOf(answers)}\n\nMust include: ${essentials}.\nPick ${MAX_ITEMS} items total.\nStarting palette (adjust freely to suit the brief): ${JSON.stringify(preset.colors)}\n\nCatalog (id | name | category | styles | price | description):\n${catalog}`,
  })
  if (!output) throw new Error("The model returned no structured output")
  const byId = new Map(pool.map((p) => [p.id, p]))
  const proposed = output.items
    .filter((i) => byId.has(i.productId))
    .map((i) => ({ p: byId.get(i.productId)!, reason: i.reason }))
  const fallback = pool
    .filter(
      (p) => !proposed.some((e) => e.p.id === p.id) && p.category !== "decor"
    )
    .map((p) => ({
      p,
      reason: `Added to complete the room: ${p.description.split(". ")[0].replace(/\.$/, "").toLowerCase()}.`,
      fit:
        (p.styles.includes(answers.style) ? 1 : 0) +
        priceBias(p, pool, answers.budget),
    }))
    .sort((x, y) => y.fit - x.fit)
  const items: PickedItem[] = selectItems(
    answers.room,
    proposed,
    fallback,
    MIN_ITEMS
  ).map((e) => ({
    productId: e.p.id,
    reason: e.reason,
  }))
  const palette = Object.fromEntries(
    Object.entries(preset.colors).map(([k, v]) => {
      const c = output.palette[k as keyof Palette]
      return [k, typeof c === "string" && HEX.test(c) ? c : v]
    })
  ) as unknown as Palette
  return {
    title: output.title,
    summary: output.summary,
    palette,
    lighting: answers.lighting,
    items,
    engine: { mode: "llm", model, ms: Date.now() - started },
  }
}
