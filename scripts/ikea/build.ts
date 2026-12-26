import { spawn } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { cpus } from "node:os"
import sharp from "sharp"

import type { Manual } from "../../lib/assembly/types"
import { buildModel } from "../../lib/model"
import { drawSheet } from "../../lib/model/draw"
import type { Category, Product, Style, Surface } from "../../lib/types"
import { adopt, resolve } from "./assembly"
import { PLACES } from "./measure"
import { STRAY } from "./rules"
import {
  read,
  shaped,
  twinsOf,
  type Entry,
  type Item,
  type Page,
} from "./specs"

type Listed = Item & {
  itemNo: string
  price: number
  url: string
  image: string
  images: [string, string][]
  colors?: string[]
  rating?: number
  ratingCount?: number
  outdoor?: boolean
}
type Plan = Manual & { books: string[] }

const SPRITES = "public/sprites"
const MANUALS = "public/manuals"
const FLAT: Category[] = ["rug", "wall-art", "cushion"]

const WORDS: Record<Style, RegExp> = {
  scandinavian:
    /\b(white|birch|oak|light|pine|beige|ash|natural|off-white|light gray|wool|scandinavian|nordic|cozy)\b/g,
  japandi:
    /\b(bamboo|low|natural|linen|rattan|paper|calm|dark brown|black-brown|minimalist|minimal|japanese|serene|simple|oak)\b/g,
  modern:
    /\b(black|glass|gray|grey|anthracite|high-gloss|chrome|geometric|lacquered|contemporary|clean|sleek)\b/g,
  industrial:
    /\b(black|metal|steel|dark|anthracite|wire|iron|galvanized|concrete|rustic|raw|robust)\b/g,
  bohemian:
    /\b(rattan|bamboo|jute|pattern|patterned|green|multicolor|woven|velvet|terracotta|handmade|seagrass|floral|yellow|orange|pink|colorful)\b/g,
  classic:
    /\b(brown|dark brown|walnut|velvet|wingback|leather|tufted|high.back|rolled arms|traditional|classic|antique|elegant|mahogany|timeless)\b/g,
}

const hex = (c: string) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)

function look(spec: Entry) {
  const out: Record<Style, number> = {
    scandinavian: 0,
    japandi: 0,
    modern: 0,
    industrial: 0,
    bohemian: 0,
    classic: 0,
  }
  for (const [slot, [color, kind]] of Object.entries(spec.mats)) {
    if (/bedding|handle/.test(slot)) continue
    const [r, g, b] = hex(color)
    const light = (r + g + b) / 3
    const vivid = Math.max(r, g, b) - Math.min(r, g, b)
    if (kind === "wood") {
      if (light > 0.6) {
        out.scandinavian += 1.4
        out.japandi += 1
      } else if (light < 0.34) {
        out.classic += 1
        out.japandi += 0.7
        out.industrial += 0.6
      } else out.classic += 0.8
    }
    if (kind === "weave") {
      out.bohemian += 1.6
      out.japandi += 0.8
    }
    if (kind === "metal" || kind === "chrome") {
      out.industrial += light < 0.35 ? 1.4 : 0.5
      out.modern += 0.8
    }
    if (kind === "gloss" || kind === "glass" || kind === "plastic")
      out.modern += 1
    if (kind === "leather") {
      out.classic += 1
      out.industrial += 0.7
    }
    if (kind === "velvet") {
      out.classic += 1
      out.bohemian += 0.6
    }
    if (kind === "fabric" && vivid > 0.22) out.bohemian += 0.8
    if (light > 0.82 && vivid < 0.1) {
      out.scandinavian += 0.9
      out.modern += 0.6
    }
    if (light < 0.22) {
      out.modern += 0.6
      out.industrial += 0.5
    }
  }
  return out
}

const tidyText = (s = "") => s.replace(/\s+/g, " ").trim()
const stop = (s: string) => (s ? s.replace(/[.\s]*$/, ".") : "")

function describe(p: Listed, page: Page, spec: Entry) {
  const text =
    `${p.typeName} ${p.design ?? ""} ${p.imageAlt ?? ""} ${page.summary ?? ""}`.toLowerCase()
  const seen = look(spec)
  const scores = (Object.keys(WORDS) as Style[])
    .map((s) => [s, (text.match(WORDS[s]) ?? []).length + seen[s]] as const)
    .sort((a, b) => b[1] - a[1])
  const best = scores[0][1]
  const styles = scores
    .filter(([, n]) => n > 0.5 && n >= best - 1.2)
    .slice(0, 3)
    .map(([s]) => s)
  const materials = [
    ...new Set(
      page.materials
        .map(([, , m]) =>
          tidyText(m)
            .split(",")[0]
            .replace(/^\d+% /, "")
            .replace(/\s*\(.*?\)/g, "")
            .toLowerCase()
        )
        .filter((m) => m && m.length < 34)
    ),
  ].slice(0, 3)
  return {
    styles: styles.length ? styles : (["scandinavian", "modern"] as Style[]),
    materials,
    description: tidyText(
      `${stop(tidyText(page.summary)) || stop(tidyText(p.imageAlt))}`
    ).slice(0, 260),
  }
}

async function cropOf(
  file: string,
  ratio: number,
  round: boolean
): Promise<Product["crop"]> {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const px = (x: number, y: number) => {
    const i = (y * W + x) * C
    return [data[i], data[i + 1], data[i + 2]]
  }
  const corners = [px(2, 2), px(W - 3, 2), px(2, H - 3), px(W - 3, H - 3)]
  const bg = [0, 1, 2].map(
    (k) => corners.map((c) => c[k]).sort((a, b) => a - b)[2]
  )
  const r = (v: number) => Math.round(v * 1000) / 1000
  let best: { crop: Product["crop"]; miss: number } | null = null
  for (const level of [60, 36, 22, 12]) {
    const cols = new Uint32Array(W)
    const rows = new Uint32Array(H)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = px(x, y)
        if (Math.max(...p.map((v, k) => Math.abs(v - bg[k]))) > level) {
          cols[x]++
          rows[y]++
        }
      }
    const share = round ? 0.12 : 0.55
    const span = (list: Uint32Array) => {
      const need = Math.max(...list) * share
      let a = 0
      let z = list.length - 1
      while (a < z && list[a] <= need) a++
      while (z > a && list[z] <= need) z--
      return [a, z]
    }
    const [x0, x1] = span(cols)
    const [y0, y1] = span(rows)
    const [bw, bh] = [x1 - x0, y1 - y0]
    if (bw < W * 0.14 || bh < H * 0.14) continue
    const seen = Math.max(bw, bh) / Math.min(bw, bh)
    const miss = Math.abs(seen - ratio) / ratio
    const inset = round ? 0.002 : 0.012
    if (!best || miss < best.miss - 0.02)
      best = {
        miss,
        crop: [
          r((x0 + bw * inset) / W),
          r((y0 + bh * inset) / H),
          r((bw * (1 - inset * 2)) / W),
          r((bh * (1 - inset * 2)) / H),
        ],
      }
  }
  return best && best.miss < 0.3 ? best.crop : undefined
}

const round = (s?: Surface) =>
  s && {
    y: Math.round(s.y * 10) / 10,
    w: Math.round(s.w * 10) / 10,
    d: Math.round(s.d * 10) / 10,
    z: Math.round(s.z * 10) / 10,
  }

const IMG = ".cache/ikea/img"
const selected = read<Listed[]>("data/ikea/selected.json")
const pages = new Map(
  read<Page[]>("data/ikea/pages.json").map((p) => [p.id, p])
)
const specs = read<Record<string, Entry>>("data/ikea/specs.json")
const plans: Record<string, Plan> = existsSync("data/ikea/assembly.json")
  ? read("data/ikea/assembly.json")
  : {}

const shard = process.env.SHARD?.split("/").map(Number)
if (shard) {
  const [i, n] = shard
  const mine = JSON.parse(readFileSync("data/ikea/catalog.json", "utf8"))
  for (const [k, p] of (mine as Product[]).entries()) {
    if (k % n !== i) continue
    const { svg } = drawSheet(
      buildModel(p.spec, p.dims, { interior: false }),
      "s",
      ["z"]
    )
    writeFileSync(`${SPRITES}/${p.id}.svg`, svg)
  }
  process.exit(0)
}

const started = Date.now()
const leaders = new Map<string, string>()
for (const g of twinsOf(selected, pages))
  for (const p of g) leaders.set(p.id, g[0].id)

rmSync(MANUALS, { recursive: true, force: true })
mkdirSync(MANUALS, { recursive: true })
let guided = 0
const catalog: Product[] = []
for (const p of selected) {
  if (STRAY.test(`${p.name} ${p.typeName}`)) continue
  const raw = specs[p.id]
  const page = pages.get(p.id)
  if (!raw || !page) continue
  const { spec, dims } = shaped(p, page, raw)
  const model = buildModel(spec, dims)
  const { styles, materials, description } = describe(p, page, raw)
  const category = p.category as Category
  const place = PLACES[p.category]
  const crop =
    FLAT.includes(category) && existsSync(`${IMG}/${p.id}.jpg`)
      ? await cropOf(
          `${IMG}/${p.id}.jpg`,
          category === "rug"
            ? Math.max(dims.w, dims.d) / Math.min(dims.w, dims.d)
            : Math.max(dims.w, dims.h) / Math.min(dims.w, dims.h),
          "shape" in spec &&
            ["round", "oval", "pebble"].includes(String(spec.shape))
        )
      : undefined
  const leader = plans[p.id] ? p.id : leaders.get(p.id)!
  const plan = plans[leader]
  let manual: Product["manual"]
  if (plan) {
    const taken = new Set<string>()
    const steps = plan.steps.map((s) => ({
      ...s,
      parts: s.parts
        .flatMap((id) =>
          model.parts.some((q) => q.id === id) ? [id] : resolve(id, model.parts)
        )
        .filter((id) => !taken.has(id) && taken.add(id)),
    }))
    const missing = model.parts.map((q) => q.id).filter((id) => !taken.has(id))
    const done = adopt({ ...plan, steps }, missing, model.parts)
    writeFileSync(`${MANUALS}/${p.id}.json`, JSON.stringify(done))
    manual = {
      key: p.id,
      steps: done.steps.length,
      minutes: done.minutes,
      people: done.people,
    }
    guided++
  }
  const gallery = p.images
    .filter(([kind]) => /CONTEXT|FUNCTIONAL|INSPIRATIONAL/.test(kind))
    .map(([, url]) => url)
    .slice(0, 2)
  catalog.push({
    id: `ikea-${p.id}`,
    name: p.name,
    type: p.typeName,
    maker: "IKEA",
    rooms: [],
    category,
    placement: place.place,
    ...(place.hosts ? { hosts: place.hosts } : {}),
    styles,
    price: p.price,
    materials,
    description,
    url: p.url,
    image: p.image,
    ...(gallery.length ? { gallery } : {}),
    ...(crop ? { crop } : {}),
    colors: [
      ...new Set(
        Object.entries(raw.mats)
          .filter(([slot]) => !/handle|bedding|bulb/.test(slot))
          .map(([, [c]]) => c)
      ),
    ].slice(0, 3),
    ...(p.rating
      ? { rating: { value: p.rating, count: p.ratingCount ?? 0 } }
      : {}),
    dims,
    spec,
    ...(p.outdoor ? { outdoor: true } : {}),
    ...(model.surface ? { top: round(model.surface) } : {}),
    ...(model.seat ? { seat: round(model.seat) } : {}),
    ...(manual ? { manual } : {}),
  })
}
const CATALOG = "data/ikea/catalog.json"
const RETIRED = "data/ikea/retired.json"
type Retired = Record<string, [to: string, w: number, d: number]>

function closest(p: Product) {
  const shade = hex(p.colors?.[0] ?? "#999999")
  const gap = (a: number, b: number) => Math.abs(Math.log(a / b))
  const far = (q: Product) =>
    (q.name === p.name ? 0 : 1) +
    gap(q.dims.w, p.dims.w) +
    gap(q.dims.d, p.dims.d) +
    gap(q.dims.h, p.dims.h) * 0.6 +
    gap(q.price || 1, p.price || 1) * 0.3 +
    hex(q.colors?.[0] ?? "#999999").reduce(
      (s, v, i) => s + Math.abs(v - shade[i]) * 0.4,
      0
    )
  return catalog
    .filter((q) => q.category === p.category)
    .map((q) => ({
      id: q.id,
      far: far(q) + (Boolean(q.outdoor) === Boolean(p.outdoor) ? 0 : 4),
    }))
    .sort((a, b) => a.far - b.far)[0]?.id
}

const before = process.env.BEFORE ?? CATALOG
const current = new Set(catalog.map((p) => p.id))
const retired: Retired = existsSync(RETIRED) ? read(RETIRED) : {}
for (const p of existsSync(before) ? read<Product[]>(before) : []) {
  if (current.has(p.id)) continue
  const to = closest(p)
  if (to) retired[p.id] = [to, p.dims.w, p.dims.d]
}
for (const [id, [to, w, d]] of Object.entries(retired)) {
  if (current.has(id)) delete retired[id]
  else if (!current.has(to) && retired[to]) retired[id] = [retired[to][0], w, d]
}
writeFileSync(RETIRED, JSON.stringify(retired))
writeFileSync(CATALOG, JSON.stringify(catalog))
writeFileSync(
  "lib/ikea-stats.json",
  JSON.stringify({
    products: catalog.length,
    categories: new Set(catalog.map((p) => p.category)).size,
    manuals: guided,
  })
)
console.log(
  `${catalog.length} products, ${guided} with a manual, ${((Date.now() - started) / 1000).toFixed(0)}s`
)

if (!process.env.NO_SPRITES) {
  rmSync(SPRITES, { recursive: true, force: true })
  mkdirSync(SPRITES, { recursive: true })
  const n = Math.max(2, Math.min(10, cpus().length - 2))
  await Promise.all(
    Array.from(
      { length: n },
      (_, i) =>
        new Promise<void>((done, fail) => {
          const child = spawn("npx", ["tsx", "scripts/ikea/build.ts"], {
            env: { ...process.env, SHARD: `${i}/${n}` },
            stdio: "inherit",
          })
          child.on("exit", (code) =>
            code ? fail(new Error(`shard ${i} failed`)) : done()
          )
        })
    )
  )
  console.log(`sprites drawn, ${((Date.now() - started) / 1000).toFixed(0)}s`)
}
