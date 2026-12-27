import "server-only"

import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import {
  cosineSimilarity,
  embedMany,
  generateText,
  Output,
  isStepCount,
  tool,
  APICallError,
} from "ai"
import { z } from "zod"

import { productText, sizeText } from "@/lib/catalog"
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
import type {
  Answers,
  Design,
  Palette,
  PickedItem,
  Product,
  Category,
} from "@/lib/types"
import { decide, type DecisionQuestion, type Gateway } from "./gateway"
import { guideBody, guideSection, guideTitle } from "@/lib/furniture"
import { finishing, PRODUCTS, shortlist } from "./ikea"

const CACHE_DIR = join(process.cwd(), ".cache", "embeddings")
const memory = new Map<string, Promise<Map<string, number[]>>>()

async function savedEmbeddings(model: string) {
  const cached = memory.get(model)
  if (cached) return cached
  const job = (async () => {
    const raw = await readFile(join(CACHE_DIR, `${model}.json`), "utf8")
    const saved = JSON.parse(raw) as Record<
      string,
      { text: string; v: number[] }
    >
    return new Map(
      Object.entries(saved).map(([id, e]) => [`${id}|${e.text}`, e.v])
    )
  })().catch(() => new Map<string, number[]>())
  memory.set(model, job)
  return job
}

async function catalogEmbeddings(
  gateway: Gateway,
  model: string,
  products: Product[]
) {
  const saved = await savedEmbeddings(model)
  const texts = products.map(productText)
  const missing = products.filter((p, i) => !saved.has(`${p.id}|${texts[i]}`))
  if (missing.length) {
    const { embeddings } = await embedMany({
      model: gateway.embedding(model),
      values: missing.map(productText),
      maxParallelCalls: 4,
    })
    missing.forEach((p, i) =>
      saved.set(`${p.id}|${productText(p)}`, embeddings[i])
    )
    try {
      await mkdir(CACHE_DIR, { recursive: true })
      await writeFile(
        join(CACHE_DIR, `${model}.json`),
        JSON.stringify(
          Object.fromEntries(
            [...saved].map(([key, v]) => {
              const [id, ...rest] = key.split("|")
              return [id, { text: rest.join("|"), v }]
            })
          )
        )
      )
    } catch {}
  }
  return new Map(
    products.map((p, i) => [p.id, saved.get(`${p.id}|${texts[i]}`)!])
  )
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
  gateway: Gateway,
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = shortlist(answers, 25, 0)
  const facets = facetsOf(answers)
  const keys = Object.keys(facets) as (keyof typeof facets)[]
  const [vectors, query] = await Promise.all([
    catalogEmbeddings(gateway, model, pool),
    embedMany({
      model: gateway.embedding(model),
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
    answers,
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
    items: [...items, ...finishing(answers, chosenProducts(items))],
    engine: {
      mode: "embedding",
      model,
      ms: Date.now() - started,
      usage: { input: query.usage.tokens, output: 0 },
    },
  }
}

const chosenProducts = (items: PickedItem[]) =>
  items
    .map((i) => PRODUCTS.get(i.productId))
    .filter((p): p is Product => Boolean(p))

const HEX = /^#[0-9a-fA-F]{6}$/

export async function recommendWithLLM(
  gateway: Gateway,
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = shortlist(answers, 6)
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
      .describe("Colours of the room itself, chosen around the furniture"),
    items: z
      .array(
        z.object({
          productId: z.enum(ids),
          reason: z
            .string()
            .describe("One sentence on why this piece fits the brief"),
        })
      )
      .describe(`Exactly ${MAX_ITEMS} products, each a different category`),
  })
  const groups = byCategory(pool)
  const categories = [...groups.keys()] as [Category, ...Category[]]
  const read = new Set<Category>()
  const menu = categories
    .map(
      (c) =>
        `- ${c} (${groups.get(c)!.length} in stock)${
          REQUIRES[c] ? `, needs one of: ${REQUIRES[c]!.join(", ")}` : ""
        }`
    )
    .join("\n")
  const essentials = ESSENTIALS[answers.room]
    .map((g) => g.join(" or "))
    .join("; ")
  const guideFor = (category: Category) => {
    const lines = groups
      .get(category)!
      .map(
        (p) =>
          `- \`${p.id}\` | ${p.name}${p.type ? ` ${p.type}` : ""} | ${p.styles.join(", ")} | ${p.price} | ${sizeText(p.dims)} | ${p.description}`
      )
      .join("\n")
    return `${guideBody(category)}\n\n## In stock for the ${roomLabel(answers.room).toLowerCase()}\n\nOnly these ids can be picked in this room (id | name | styles | price | size | description):\n${lines}`
  }
  const tools = {
    readCategoryGuide: tool({
      description:
        "Fetch the markdown design guide for one furniture category: its role, when it belongs, how to choose between pieces, placement, plus every product in stock for this room in that category (id | name | styles | price | description). Product ids are only listed here.",
      inputSchema: z.object({ category: z.enum(categories) }),
      execute: async ({ category }) => {
        read.add(category)
        return guideFor(category)
      },
    }),
  }
  const system =
    "You are an interior designer furnishing a room from the real IKEA catalog. Every item must be a different category. Respect 'needs' dependencies by also choosing a host item. Prefer pieces whose styles match the brief, balance the budget, and pick a harmonious palette."
  const prompt = `Brief: ${briefOf(answers)}\n\nMust include: ${essentials}.\nPick ${MAX_ITEMS} items total.\nStarting palette (adjust freely to suit the brief): ${JSON.stringify(preset.colors)}\n\nCategories available in this room:\n${menu}`
  const researchWith = (firstStep: "required" | "auto") =>
    generateText({
      model: gateway.chat(model),
      tools,
      system: `${system} First call readCategoryGuide for every category you are considering, in parallel in one step, and follow each guide. When you have read enough, reply only with the word "ready". You will be asked for the final room next.`,
      prompt,
      stopWhen: isStepCount(4),
      prepareStep: ({ stepNumber }) =>
        stepNumber === 0 ? { toolChoice: firstStep } : {},
    })
  const research = await researchWith("required").catch((error) => {
    if (APICallError.isInstance(error) && error.statusCode === 400)
      return researchWith("auto")
    throw error
  })
  const { output, totalUsage } = await generateText({
    model: gateway.chat(model),
    output: Output.object({ schema }),
    system: `${system} Choose only product ids listed in the guides below and follow each guide.`,
    prompt: `${prompt}\n\nCategory guides you fetched:\n\n${[...read].map(guideFor).join("\n\n---\n\n")}`,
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
    answers,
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
    items: [...items, ...finishing(answers, chosenProducts(items))],
    engine: {
      mode: "llm",
      model,
      ms: Date.now() - started,
      guides: [...read],
      usage: {
        input:
          (research.totalUsage.inputTokens ?? 0) +
          (totalUsage.inputTokens ?? 0),
        output:
          (research.totalUsage.outputTokens ?? 0) +
          (totalUsage.outputTokens ?? 0),
      },
    },
  }
}
function byCategory(pool: Product[]) {
  const groups = new Map<Category, Product[]>()
  for (const p of pool)
    groups.set(p.category, [...(groups.get(p.category) ?? []), p])
  return groups
}
export async function recommendWithDecisions(
  gateway: Gateway,
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = shortlist(answers, 5)
  const groups = byCategory(pool)
  const categories = [...groups.keys()]
  const label = (c: Category) => guideTitle(c).toLowerCase()
  const brief = briefOf(answers)
  const essentialGroups = ESSENTIALS[answers.room]
  const essential = new Set(essentialGroups.flat())
  const questions: DecisionQuestion[] = []
  for (const group of essentialGroups.filter((g) => g.length > 1))
    questions.push({
      type: "choice",
      name: `either:${group.join("|")}`,
      instructions: `The room needs exactly one of these. Which suits the brief best?`,
      choices: group.map((c) => ({
        value: c,
        description: `${guideSection(c, "Role")} ${guideSection(c, "When it belongs")}`,
      })),
    })
  for (const c of categories) {
    if (!essential.has(c))
      questions.push({
        type: "predicate",
        name: `want:${c}`,
        instructions: `Category guide for ${label(c)}:\n${guideSection(c, "Role")}\n${guideSection(c, "When it belongs")}\n\nThe room holds only ${MAX_ITEMS} pieces. Does a ${label(c)} deserve one of them for this brief?`,
      })
    const products = groups.get(c)!
    if (products.length > 1)
      questions.push({
        type: "choice",
        name: `pick:${c}`,
        instructions: `Category guide for ${label(c)}:\n${guideSection(c, "How to choose")}\n\nWhich ${label(c)} best fits the brief, its style and its budget?`,
        choices: products.map((p) => ({
          value: p.id,
          description: `${p.name}. ${p.styles.join(", ")}. $${p.price}. ${sizeText(p.dims)}. ${p.description}`,
        })),
      })
  }
  const { answers: decided, usage } = await decide(gateway, {
    model,
    input: `Brief: ${brief}`,
    questions,
  })
  const answer = new Map(decided.map((a) => [a.name, a]))
  const probabilityOf = (name: string, value?: string) => {
    const a = answer.get(name)
    if (!a || a.type === "refusal") return 0.5
    if (a.type === "predicate") return a.probability ?? 0.5
    const p = a.probabilities?.find((x) => x.value === value)?.probability
    return p ?? (a.choice === value ? 1 : 0)
  }
  const want = (c: Category): number => {
    if (!essential.has(c)) {
      const own = probabilityOf(`want:${c}`)
      const hosts = REQUIRES[c]?.filter((h) => groups.has(h))
      return hosts?.length ? Math.min(own, Math.max(...hosts.map(want))) : own
    }
    const group = essentialGroups.find((g) => g.includes(c))!
    return group.length > 1 ? probabilityOf(`either:${group.join("|")}`, c) : 1
  }
  const scored = pool.map((p) => {
    const n = groups.get(p.category)!.length
    const pick = n > 1 ? probabilityOf(`pick:${p.category}`, p.id) : 1
    return {
      p,
      want: want(p.category),
      pick,
      n,
      score: want(p.category) * pick,
    }
  })
  const ranked = [...scored].sort((x, y) => y.want - x.want || y.pick - x.pick)
  const chosen = selectItems(
    answers,
    ranked.filter((e) => e.want >= 0.5),
    ranked.filter((e) => e.want < 0.5),
    MIN_ITEMS
  )
  const pct = (x: number) => `${Math.round(x * 100)}%`
  const palette = PALETTES[answers.palette] ?? PALETTES.oat
  const items: PickedItem[] = chosen.map(({ p, want, pick, n, score }) => {
    const first = p.description.split(". ")[0].replace(/\.$/, "")
    const name = label(p.category)
    const odds = [
      n > 1
        ? `Top ${name} at ${pct(pick)} across ${n} options`
        : `Only ${name} in stock`,
      essential.has(p.category) && want === 1
        ? ""
        : `${pct(want)} likely the room wants one`,
    ].filter(Boolean)
    return {
      productId: p.id,
      score: Math.round(score * 1000) / 1000,
      reason: `${first}. ${odds.join("; ")}.`,
    }
  })
  return {
    title: `${palette.label} ${styleLabel(answers.style)}`,
    summary: `${questions.length} typed questions, written from ${categories.length} category guides, answered with calibrated probabilities. Each category is kept or dropped by how likely the room wants it, and each slot takes its most likely piece.`,
    palette: palette.colors,
    lighting: answers.lighting,
    items: [...items, ...finishing(answers, chosenProducts(items))],
    engine: {
      mode: "decision",
      model,
      ms: Date.now() - started,
      guides: categories,
      usage: {
        input: usage?.input_tokens ?? 0,
        output: usage?.output_tokens ?? 0,
      },
    },
  }
}
