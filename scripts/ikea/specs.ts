import { existsSync, readFileSync, writeFileSync } from "node:fs"

import type { Spec } from "../../lib/model"
import { ask, json, picture, pool, tally, type Piece } from "./ai"
import { sizeOf, type Hints } from "./measure"
import { house } from "./rules"
import { familiesOf, parseSpec, RULES, schemaText } from "./schema"

const IMG = ".cache/ikea/img"
export const OUT = process.env.OUT ?? "data/ikea/specs.json"
const SHARP = process.env.SHARP ?? "claude-sonnet-5-6"
const QUICK = process.env.QUICK ?? "claude-haiku-5-5"
const SIZE = Number(process.env.POOL ?? 24)

const SIMPLE = new Set([
  "rug",
  "mirror",
  "cushion",
  "curtain",
  "wall-art",
  "plant",
  "decor",
  "basket",
  "bin",
  "laundry",
  "play",
  "parasol",
])

export interface Item {
  id: string
  name: string
  typeName: string
  category: string
  design?: string
  measure?: string
  imageAlt?: string
  ratingCount?: number
}
export interface Page {
  id: string
  type: string
  summary: string
  materials: [string, string, string][]
  measures: [string, string][]
  packages: [string, string, number][]
  pdfs: { label: string; url: string }[]
}
export type Size = Partial<Record<"w" | "d" | "h", number>>
export type Entry = Spec & { size?: Size }

export const read = <T>(file: string): T =>
  JSON.parse(readFileSync(file, "utf8"))

function shapeOfSofa(p: Pick<Item, "name" | "typeName">, spec: Entry): Entry {
  if (spec.family !== "sofa") return spec
  if (p.name === "JÄTTEBO" && spec.back.type !== "none") {
    const seats = Math.max(spec.seats, /^4-seat/.test(p.typeName) ? 3 : 2)
    spec = {
      ...spec,
      seats,
      back: { type: "tight", height: 71, cushions: seats, thickness: 25 },
      seat: { ...spec.seat, thickness: 22 },
    }
  }
  if (spec.layout !== "u") return spec
  const type = p.typeName
  if (/mod corner|3-seat corner/i.test(type))
    return {
      ...spec,
      layout: "corner-left",
      arms: { ...spec.arms, sides: p.name === "JÄTTEBO" ? "left" : "none" },
    }
  if (/with chaises|^3\.5-seat mod/i.test(type))
    return { ...spec, layout: "chaise-both" }
  if (p.name === "UPPÅKRA" && !/u-shaped/i.test(type))
    return { ...spec, layout: "straight" }
  if (/chais|u-shaped/i.test(type) || /MORABO|JÄTTEBO/.test(p.name))
    return {
      ...spec,
      layout: "corner-left-chaise",
      ...(p.name === "KIVIK" && spec.size
        ? { size: { w: 387, d: 256.9, h: 82.9 } }
        : {}),
    }
  return spec
}

// KALLAX shelves run through and the short dividers stand between them.
function shelvesOfKallax(p: Pick<Item, "name">, spec: Entry): Entry {
  if (spec.family !== "case" || !/^KALLAX/.test(p.name)) return spec
  if (spec.split !== "cols" || spec.groups.length < 2) return spec
  const [first] = spec.groups
  const same = spec.groups.every(
    (g) =>
      g.cells.length === first.cells.length &&
      g.cells.every((c, i) => Math.abs(c.size - first.cells[i].size) < 0.05)
  )
  if (!same || first.cells.length < 2) return spec
  return {
    ...spec,
    split: "rows",
    groups: first.cells.map((c, i) => ({
      size: c.size,
      cells: spec.groups.map((g) => ({ ...g.cells[i], size: g.size })),
    })),
  }
}

export const tidy = (p: Pick<Item, "name" | "typeName">, spec: Entry): Entry =>
  house(p, shelvesOfKallax(p, shapeOfSofa(p, spec)))

export function shaped(p: Item, page: Page | undefined, entry: Entry) {
  const { size, ...spec } = tidy(p, entry)
  const dims = { ...sizeOf(p, page?.measures ?? []).dims, ...(size ?? {}) }
  if (spec.family === "table" && spec.hutch && dims.h - spec.hutch.height < 55)
    dims.h += spec.hutch.height
  if (p.name === "ELVARLI") dims.h = Math.min(dims.h, 246)
  return { spec: spec as Spec, dims }
}

const AXES = { w: "width", d: "depth", h: "height" } as const

const alive = (p: Item) =>
  p.category === "plant" && !/pot$|stand|holder/i.test(p.typeName)

export function facts(p: Item, page: Page | undefined) {
  const known = sizeOf(p, page?.measures ?? [])
  const { dims, hints } = known
  const plant = alive(p)
  const measured = (page?.measures ?? []).some(([n]) => /height/i.test(n))
  const tall = plant && measured ? dims.h : undefined
  const guess = plant ? (["w", "d", "h"] as const).slice() : known.guess
  const cm = (page?.measures ?? [])
    .filter(([n]) => !/load|weight|tested|area|power|life|flux/i.test(n))
    .slice(0, 22)
    .map(([n, v]) => `${n} ${v}`)
    .join("; ")
  const lengths = Object.entries(hints as Hints)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}=${v}`)
    .join(", ")
  const parts = (page?.packages ?? [])
    .map(([n, t, q]) => `${q}x ${n} ${t}`)
    .slice(0, 14)
    .join("; ")
  return {
    dims,
    guess,
    tall,
    text: [
      `Product: ${p.name} ${p.typeName}${p.design ? `, ${p.design}` : ""} (${p.category})`,
      `Overall size in cm: ${(["w", "d", "h"] as const)
        .map((a) =>
          guess.includes(a) ? `${AXES[a]} unknown` : `${AXES[a]} ${dims[a]}`
        )
        .join(", ")}`,
      plant &&
        `Add "size":{"w":cm,"d":cm,"h":cm}: how wide the leaves spread and how high the plant is with its pot when it stands on a table${tall ? ` (IKEA says ${tall} cm high)` : ""}. For a hanging plant count the pot and the leaves above it, not the vines. If the photo shows several pots, describe one of them.`,
      !plant &&
        guess.length &&
        `Add "size":{${guess.map((a) => `"${a}":cm`).join(",")}} with your best estimate of the unknown ${guess.map((a) => AXES[a]).join(" and ")}, from the photo and what you know about this IKEA product.`,
      lengths && `Known lengths in cm: ${lengths}`,
      cm && `Listing measurements: ${cm}`,
      parts && `Packages: ${parts}`,
      page?.materials.length &&
        `Materials: ${page.materials
          .map(([a, b, c]) => [a, b, c].filter(Boolean).join(" "))
          .join("; ")
          .slice(0, 420)}`,
      p.imageAlt && `Photo: ${p.imageAlt}`,
      page?.summary && `Text: ${page.summary.slice(0, 260)}`,
    ]
      .filter(Boolean)
      .join("\n"),
  }
}

export async function extract(
  p: Item,
  page: Page | undefined,
  model: string,
  twin?: Entry
): Promise<Entry> {
  const families = familiesOf(p.category)
  const known = facts(p, page)
  const content: Piece[] = [{ type: "text", text: "Product photo:" }]
  content.push(picture(`${IMG}/${p.id}.jpg`))
  if (!twin && existsSync(`${IMG}/${p.id}-m.jpg`)) {
    content.push({ type: "text", text: "Drawing with measurements:" })
    content.push(picture(`${IMG}/${p.id}-m.jpg`))
  }
  content.push({ type: "text", text: known.text })
  if (twin)
    content.push({
      type: "text",
      text: `This is the spec of the same product in another colour or finish:\n${JSON.stringify(twin)}\nReturn the full spec of the product in THIS photo. Set "mats" to the colours and materials you see here. Change the structure only where the photo clearly shows something else (door style, handles, legs, number of parts).`,
    })
  const system = `${RULES}\n\n${schemaText(twin ? [twin.family as never] : families)}`
  let problem = ""
  for (let attempt = 0; attempt < 3; attempt++) {
    const answer = await ask(
      model,
      system,
      problem
        ? [
            ...content,
            {
              type: "text",
              text: `Your last answer was rejected: ${problem}. Send the corrected JSON object only.`,
            },
          ]
        : content
    )
    try {
      const raw = json<{ size?: Record<string, unknown> }>(answer)
      const spec: Entry = parseSpec(raw, families)
      const size: Size = {}
      for (const a of known.guess) {
        const v = Number(raw.size?.[a])
        if (Number.isFinite(v) && v > 0.4 && v < 600)
          size[a] = Math.round(v * 10) / 10
      }
      if (known.tall && spec.family === "plant" && spec.plant !== "trailing")
        size.h = known.tall
      return Object.keys(size).length ? { ...spec, size } : spec
    } catch (e) {
      problem = (e as Error).message
    }
  }
  throw new Error(problem)
}

const FRONTED = /^(case|table)$/

export function twinsOf(items: Item[], pages: Map<string, Page>) {
  const groups = new Map<string, Item[]>()
  for (const p of items) {
    const { dims } = sizeOf(p, pages.get(p.id)?.measures ?? [])
    const loose = FRONTED.test(familiesOf(p.category)[0])
      ? (p.design ?? "").split("/").slice(1).join("/")
      : ""
    const key = [
      p.name,
      p.typeName,
      p.category,
      ...[dims.w, dims.d, dims.h].map(Math.round),
      loose,
    ].join("|")
    groups.set(key, [...(groups.get(key) ?? []), p])
  }
  return [...groups.values()]
}

if (process.argv[1]?.endsWith("specs.ts")) {
  const selected = read<Item[]>("data/ikea/selected.json")
  const pages = new Map(
    read<Page[]>("data/ikea/pages.json").map((p) => [p.id, p])
  )
  const specs: Record<string, Entry> = existsSync(OUT) ? read(OUT) : {}
  const only = process.env.IDS?.split(",")
  const groups = twinsOf(
    selected.filter((p) => existsSync(`${IMG}/${p.id}.jpg`)),
    pages
  )
  const firsts = groups
    .map((g) => g[0])
    .filter((p) => (only ? only.includes(p.id) : !specs[p.id]))
  const failed: string[] = []
  let since = 0
  const work = async (p: Item, model: string, twin?: Entry) => {
    try {
      specs[p.id] = await extract(p, pages.get(p.id), model, twin)
    } catch (e) {
      if ((e as { fatal?: boolean }).fatal) throw e
      failed.push(`${p.id} ${p.name}: ${(e as Error).message.slice(0, 120)}`)
    }
    if (++since % 100 === 0) writeFileSync(OUT, JSON.stringify(specs))
  }
  console.log(`${groups.length} designs, ${firsts.length} to look at`)
  await pool(firsts, SIZE, (p) =>
    work(p, SIMPLE.has(p.category) ? QUICK : SHARP)
  )
  const rest = groups.flatMap((g) =>
    g
      .slice(1)
      .filter((p) => (only ? only.includes(p.id) : !specs[p.id]))
      .map((p) => ({ p, twin: specs[g[0].id] }))
  )
  console.log(`${rest.length} colour variants to match`)
  await pool(rest, SIZE, ({ p, twin }) => work(p, QUICK, twin))
  writeFileSync(OUT, JSON.stringify(specs))
  console.log(`${Object.keys(specs).length} specs, ${failed.length} failed`)
  console.log(failed.slice(0, 20).join("\n"))
  console.log(JSON.stringify(tally))
}
