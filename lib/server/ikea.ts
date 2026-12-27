import "server-only"

import data from "@/data/ikea/catalog.json"
import { PRODUCTS, registerProducts } from "@/lib/catalog"
import { ROOM_SIZES } from "@/lib/layout/room"
import { PALETTES, roomLabel, styleLabel } from "@/lib/options"
import {
  ESSENTIALS,
  FINISHING,
  MAX_ITEMS,
  ROOM_CATEGORIES,
  selectItems,
} from "@/lib/rules"
import {
  ROOM_TYPES,
  isOutdoorRoom,
  type Answers,
  type Category,
  type Design,
  type Palette,
  type PickedItem,
  type Product,
  type RoomSize,
  type RoomType,
} from "@/lib/types"

const KIDS =
  /\b(child|children|child's|children's|kids?|junior|toddler|baby|crib|doll)\b/i
const YOUNG: RoomType[] = ["kids", "nursery"]

const forKids = (p: Pick<Product, "type" | "category">) =>
  p.category === "crib" || p.category === "play" || KIDS.test(p.type ?? "")

const known = new Map<string, RoomType[]>()
function roomsFor(p: Product) {
  const kids = forKids(p)
  const key = `${p.category} ${p.outdoor ?? false} ${kids}`
  const rooms =
    known.get(key) ??
    ROOM_TYPES.filter(
      (r) =>
        ROOM_CATEGORIES[r].includes(p.category) &&
        isOutdoorRoom(r) === Boolean(p.outdoor) &&
        (!kids || YOUNG.includes(r))
    )
  known.set(key, rooms)
  return rooms
}

const ALL = data as unknown as Product[]
for (const p of ALL) p.rooms = roomsFor(p)
registerProducts(ALL)
// Only here it holds the whole catalog: every route runs on its own.
export { PRODUCTS }

// Parts of other furniture are drawn for homes that have them, but never suggested.
const isPart = ({ name, type }: Product) =>
  /lighting strip|^connector\b/i.test(type ?? "") ||
  (name === "BESTÅ" && type === "Frame")

export const IKEA = ALL.filter((p) => !isPart(p))
const byCategory = new Map<Category, Product[]>()
for (const p of IKEA) {
  const shelf = byCategory.get(p.category)
  if (shelf) shelf.push(p)
  else byCategory.set(p.category, [p])
}

export const roomSizeOf = (a: Answers): RoomSize => a.size ?? ROOM_SIZES[a.room]

export function fitsRoom(p: Product, size: RoomSize) {
  const [long, short] = [Math.max(size.w, size.d), Math.min(size.w, size.d)]
  const { w, d, h } = p.dims
  const wide = Math.max(w, d)
  const deep = Math.min(w, d)
  if (h > 246) return false
  switch (p.category) {
    case "rug":
      return wide <= long - 50 && deep <= short - 50
    case "sofa":
      return w <= long - 40 && d <= short * 0.62
    case "bed":
    case "crib":
      return deep <= long - 60 && wide <= short - 45
    case "dining-table":
      return deep <= short - 150 && wide <= long - 130
    case "bar":
      return deep <= short - 170 && wide <= long - 120
    case "wardrobe":
    case "shelving":
    case "media":
    case "sideboard":
      return w <= long * 0.62 && d <= short * 0.3
    case "curtain":
    case "cushion":
      return true
    default:
      return wide <= long * 0.6 && deep <= short * 0.55
  }
}

const isDaybed = (p: Product) =>
  p.spec.family === "bed" && p.spec.kind !== "frame" && p.spec.kind !== "canopy"

const empty = (p: Product) =>
  p.spec.family === "plant" && p.spec.plant === "none"

export function poolForRoom(room: RoomType, size: RoomSize = ROOM_SIZES[room]) {
  return ROOM_CATEGORIES[room].flatMap((c) => {
    const mine = byCategory.get(c)?.filter((p) => p.rooms.includes(room)) ?? []
    const fits = mine.filter((p) => fitsRoom(p, size) && !empty(p))
    return fits.length ? fits : mine
  })
}

export function productsFor(items: Pick<PickedItem, "productId">[]) {
  return items
    .map((i) => PRODUCTS.get(i.productId))
    .filter((p): p is Product => Boolean(p))
}

const FOCUS_HINTS: [RegExp, Category[]][] = [
  [/movie|gaming|tv/, ["media", "audio", "sofa", "lamp-floor", "ottoman"]],
  [
    /host|entertain|dinner|part(y|ies)|gather|seats|meals/,
    [
      "dining-table",
      "dining-chair",
      "sideboard",
      "bar",
      "armchair",
      "ottoman",
      "lamp-ceiling",
    ],
  ],
  [
    /read|book|music|plant/,
    ["shelving", "armchair", "lamp-floor", "plant", "side-table", "audio"],
  ],
  [
    /work|focus|call|creative|homework|paper|files|sketch/,
    ["desk", "desk-chair", "lamp-table", "shelving", "wall-shelf"],
  ],
  [
    /sleep|rest|nap|calm|night/,
    ["nightstand", "lamp-table", "curtain", "rug", "wardrobe"],
  ],
  [
    /storage|toy|clothes|wardrobe|shoes|supplies|hid|files|grows/,
    [
      "shelving",
      "dresser",
      "wardrobe",
      "shoe-storage",
      "bath-storage",
      "upper-cabinet",
      "sideboard",
      "basket",
    ],
  ],
  [
    /kid|play|sleepover/,
    ["play", "rug", "shelving", "stool", "desk", "desk-chair"],
  ],
  [
    /cook|coffee|breakfast|eat/,
    [
      "counter",
      "upper-cabinet",
      "hood",
      "appliance",
      "bar",
      "bar-stool",
      "dining-table",
      "cart",
    ],
  ],
  [/spa|soak/, ["plant", "rug", "stool", "bath-storage"]],
  [
    /laundry|fold|dry|sort/,
    ["laundry", "counter", "shelving", "upper-cabinet", "basket"],
  ],
  [/feed|chang|diaper/, ["armchair", "dresser", "ottoman", "lamp-floor"]],
  [
    /impression|welcome|keys|mail|bags|family drop|narrow/,
    ["mirror", "coat-rack", "side-table", "shoe-storage", "rug"],
  ],
  [
    /ready|boutique|accessor|display|glass/,
    ["mirror", "ottoman", "bench", "dresser", "sideboard", "shelving"],
  ],
  [/sunbath|loung/, ["lounger", "sofa", "armchair", "parasol"]],
  [/grill|barbecue|al fresco/, ["grill", "dining-table", "parasol"]],
]

function focusCategories(a: Answers) {
  const text = `${a.focus} ${a.notes ?? ""}`.toLowerCase()
  return new Set(
    FOCUS_HINTS.filter(([re]) => re.test(text)).flatMap(([, c]) => c)
  )
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

const apart = (a: string, b: string) => {
  const [p, q] = [rgb(a), rgb(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / 441
}

function colorAffinity(p: Product, palette: Palette) {
  if (!p.colors?.length) return 0.5
  const targets = [
    palette.fabric,
    palette.wood,
    palette.accent,
    palette.linen,
    palette.floor,
  ]
  return (
    1 - Math.min(...p.colors.flatMap((c) => targets.map((t) => apart(c, t))))
  )
}

function priceRanks(pool: Product[]) {
  const peers = new Map<Category, number[]>()
  for (const p of pool)
    peers.set(p.category, [...(peers.get(p.category) ?? []), p.price])
  for (const list of peers.values()) list.sort((a, b) => a - b)
  return (p: Product) => {
    const list = peers.get(p.category)!
    return list.length < 2
      ? 0.5
      : list.findIndex((v) => v >= p.price) / (list.length - 1)
  }
}

const tokens = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 3)

interface Scored {
  p: Product
  score: number
  rank: number
  affinity: number
}

const IDEAL: Partial<Record<Category, number>> = {
  sofa: 0.42,
  bed: 0.4,
  media: 0.36,
  shelving: 0.24,
  wardrobe: 0.34,
  "dining-table": 0.36,
  desk: 0.36,
  sideboard: 0.34,
  dresser: 0.26,
  vanity: 0.28,
}

function scoreProducts(a: Answers, pool: Product[], jitter: number): Scored[] {
  const palette = (PALETTES[a.palette] ?? PALETTES.oat).colors
  const size = roomSizeOf(a)
  const [long, short] = [Math.max(size.w, size.d), Math.min(size.w, size.d)]
  const notes = new Set(tokens(a.notes ?? ""))
  const rankOf = priceRanks(pool)
  const sign = { lean: -1, balanced: 0, splurge: 1 }[a.budget]
  return pool.map((p) => {
    const rank = rankOf(p)
    const affinity = colorAffinity(p, palette)
    const style =
      p.styles[0] === a.style ? 1 : p.styles.includes(a.style) ? 0.72 : 0
    const budget =
      sign === 0 ? -Math.abs(rank - 0.5) * 0.5 : (rank * 2 - 1) * sign * 0.45
    const rating = p.rating
      ? (p.rating.value - 3.8) * 0.2 + Math.log10(p.rating.count + 1) * 0.07
      : 0
    const hits = notes.size
      ? tokens(
          `${p.name} ${p.type ?? ""} ${p.description} ${p.materials.join(" ")}`
        ).filter((w) => notes.has(w)).length
      : 0
    const share = Math.max(p.dims.w, p.dims.d) / long
    const ideal = IDEAL[p.category]
    const scale = ideal ? -Math.abs(share - ideal) * 1.3 : 0
    const rug =
      p.category === "rug"
        ? -Math.abs((p.dims.w * p.dims.d) / (long * short) - 0.2) * 3
        : 0
    const young = YOUNG.includes(a.room) && forKids(p) ? 0.6 : 0
    return {
      p,
      rank,
      affinity,
      score:
        style +
        affinity * 0.7 +
        budget +
        rating +
        Math.min(hits, 3) * 0.35 +
        scale +
        rug +
        young +
        (a.room === "bedroom" && isDaybed(p) ? -0.8 : 0) +
        Math.random() * jitter,
    }
  })
}

export function shortlist(a: Answers, perCategory: number, jitter = 0.1) {
  const scored = scoreProducts(a, poolForRoom(a.room, roomSizeOf(a)), jitter)
  const groups = new Map<Category, Scored[]>()
  for (const s of scored)
    groups.set(s.p.category, [...(groups.get(s.p.category) ?? []), s])
  return [...groups.values()].flatMap((list) =>
    list
      .sort((x, y) => y.score - x.score)
      .slice(0, perCategory)
      .map((s) => s.p)
  )
}

const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`
const family = (p: Product) => p.name.split(/[\s/]/)[0]

function kinship(p: Product, chosen: Product[]) {
  if (!chosen.length) return 0
  const same = chosen.some((q) => family(q) === family(p)) ? 0.5 : 0
  const main = p.colors?.[0]
  if (!main) return same
  const near = Math.min(
    ...chosen.flatMap((q) =>
      (q.colors ?? []).slice(0, 2).map((c) => apart(c, main))
    )
  )
  return same + (Number.isFinite(near) ? (0.35 - near) * 0.8 : 0)
}

function reasonFor(s: Scored, a: Answers, boosted: Set<Category>) {
  const { p, rank, affinity } = s
  const style = styleLabel(a.style)
  const [first] = p.description.split(/(?<=[.!?])\s/)
  const about = first && first.length < 170 ? first : ""
  const fit = p.styles.includes(a.style)
    ? `${style} through and through`
    : `Quiet enough for a ${style.toLowerCase()} room`
  const price =
    a.budget === "lean" && rank < 0.35
      ? `, and among the cheapest at ${money(p.price)}`
      : a.budget === "splurge" && rank > 0.6
        ? `, and the statement piece at ${money(p.price)}`
        : affinity > 0.86
          ? ", and it picks up your palette"
          : ""
  return [
    about,
    `${fit}${price}.`,
    boosted.has(p.category) ? `Earns its place for ${a.focus}.` : "",
  ]
    .filter(Boolean)
    .join(" ")
}

const NOTE: Partial<Record<Category, string>> = {
  rug: "Pulls the seats together and softens the floor.",
  curtain: "Hung wider than the window, so the room looks taller.",
  "wall-art": "Hangs at eye level above the biggest piece.",
  cushion: "The cheapest way to repeat your accent colour.",
  plant: "Something alive for the empty corner.",
  "lamp-floor": "A low light for the evening.",
  "lamp-table": "A second, smaller pool of light.",
  "lamp-ceiling": "Hangs over the middle of the room.",
  "lamp-wall": "Light without taking up a surface.",
  mirror: "Doubles the daylight.",
  basket: "Hides what has no other home.",
  "upper-cabinet": "Storage above the worktop, clear of the window.",
  hood: "Centred over the hob.",
  parasol: "Shade where you sit.",
}

export function finishing(a: Answers, picked: Product[]): PickedItem[] {
  const pool = poolForRoom(a.room, roomSizeOf(a))
  const have = new Set(picked.map((p) => p.category))
  const chosen = [...picked]
  const out: PickedItem[] = []
  const spend = picked.reduce((s, p) => s + p.price, 0)
  for (const group of FINISHING[a.room]) {
    if (group.some((c) => have.has(c))) continue
    const [best] = scoreProducts(
      a,
      pool.filter((p) => group.includes(p.category)),
      0.35
    )
      .filter((s) => s.p.price <= Math.max(60, spend * 0.22))
      .map((s) => ({ ...s, score: s.score + kinship(s.p, chosen) }))
      .sort((x, y) => y.score - x.score)
    if (!best) continue
    have.add(best.p.category)
    chosen.push(best.p)
    out.push({
      productId: best.p.id,
      reason: NOTE[best.p.category] ?? "Rounds off the room.",
      extra: true,
    })
  }
  return out
}

export async function recommendInstant(
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = poolForRoom(answers.room, roomSizeOf(answers))
  const boosted = focusCategories(answers)
  const order = ROOM_CATEGORIES[answers.room]
  const essential = new Set(ESSENTIALS[answers.room].flat())
  const light = new Set(FINISHING[answers.room].flat())
  const notes = (answers.notes ?? "").toLowerCase()
  const catScore = new Map(
    order.map((c, i) => [
      c,
      (essential.has(c) ? 2 : 0) +
        (1 - i / order.length) +
        (boosted.has(c) ? 0.8 : 0) +
        (notes.includes(c.replace("-", " ")) ? 1.2 : 0) -
        (light.has(c) && !boosted.has(c) ? 0.7 : 0) +
        Math.random() * 0.5,
    ])
  )
  const groups = new Map<Category, Scored[]>()
  for (const s of scoreProducts(answers, pool, 0.45))
    groups.set(s.p.category, [...(groups.get(s.p.category) ?? []), s])
  const cats = [...groups.keys()].sort(
    (x, y) => catScore.get(y)! - catScore.get(x)!
  )
  const taken: Product[] = []
  const primary = cats.map((c) => {
    const [best] = groups
      .get(c)!
      .map((s) => ({ ...s, score: s.score + kinship(s.p, taken) }))
      .sort((x, y) => y.score - x.score)
    if (taken.length < 4) taken.push(best.p)
    return best
  })
  const fallback = cats.flatMap((c) =>
    groups
      .get(c)!
      .sort((x, y) => y.score - x.score)
      .slice(1, 4)
  )
  const chosen = selectItems(answers, primary, fallback, MAX_ITEMS)
  const palette = PALETTES[answers.palette] ?? PALETTES.oat
  const items: PickedItem[] = chosen.map((s) => ({
    productId: s.p.id,
    score: Math.round(s.score * 1000) / 1000,
    reason: reasonFor(s, answers, boosted),
  }))
  return {
    title: `${palette.label} ${styleLabel(answers.style)}`,
    summary: `The best match out of ${pool.length.toLocaleString("en-US")} IKEA pieces that fit this ${roomLabel(answers.room).toLowerCase()}.`,
    palette: palette.colors,
    lighting: answers.lighting,
    items: [
      ...items,
      ...finishing(
        answers,
        chosen.map((s) => s.p)
      ),
    ],
    engine: { mode: "instant", model, ms: Date.now() - started },
  }
}

export function similar(
  id: string,
  room: RoomType,
  size: RoomSize = ROOM_SIZES[room],
  limit = 24
): Product[] {
  const p = PRODUCTS.get(id)
  if (!p) return []
  const pool = (byCategory.get(p.category) ?? []).filter(
    (q) =>
      q.id !== id &&
      Boolean(q.outdoor) === Boolean(p.outdoor) &&
      fitsRoom(q, size)
  )
  const near = (q: Product) => {
    const color =
      p.colors?.[0] && q.colors?.[0] ? apart(p.colors[0], q.colors[0]) : 0.4
    const shape =
      Math.abs(q.dims.w - p.dims.w) / p.dims.w +
      Math.abs(q.dims.h - p.dims.h) / Math.max(20, p.dims.h)
    const style = q.styles.filter((s) => p.styles.includes(s)).length
    const loved = q.rating ? Math.log10(q.rating.count + 1) * 0.1 : 0
    return style * 0.3 + loved - color * 0.9 - Math.min(1.4, shape) * 0.5
  }
  const seen = new Set<string>()
  return pool
    .map((q) => [q, near(q)] as const)
    .sort((a, b) => b[1] - a[1])
    .filter(([q]) => {
      const key = `${q.name}|${q.colors?.[0]}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, limit)
    .map(([q]) => q)
}

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")

export function searchCatalog(o: {
  query: string
  room: RoomType
  category?: Category
  size?: RoomSize
  limit?: number
}): Product[] {
  const words = fold(o.query)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
  const size = o.size ?? ROOM_SIZES[o.room]
  const outdoor = isOutdoorRoom(o.room)
  return IKEA.flatMap((p) => {
    if (o.category && p.category !== o.category) return []
    if (Boolean(p.outdoor) !== outdoor || !fitsRoom(p, size)) return []
    const head = fold(
      `${p.name} ${p.type ?? ""} ${p.category.replace("-", " ")}`
    )
    const body = fold(`${p.description} ${p.materials.join(" ")}`)
    let score = 0
    for (const w of words) {
      if (head.includes(w)) score += 3
      else if (body.includes(w)) score += 1
      else return []
    }
    if (p.rooms.includes(o.room)) score += 1.2
    if (p.rating) score += Math.log10(p.rating.count + 1) * 0.35
    return [{ p, score }]
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, o.limit ?? 40)
    .map((s) => s.p)
}
