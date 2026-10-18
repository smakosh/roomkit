import "server-only"

import data from "@/data/ikea/catalog.json"
import { CATALOG, PRODUCTS, registerProducts } from "@/lib/catalog"
import { ROOMS } from "@/lib/layout"
import { PALETTES, roomLabel, styleLabel } from "@/lib/options"
import {
  ESSENTIALS,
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
  type RoomType,
} from "@/lib/types"

type Entry = Omit<Product, "rooms">

const KIDS =
  /\b(child|children|child's|children's|kids?|junior|toddler|baby|crib)\b/i
const YOUNG: RoomType[] = ["kids", "nursery"]

const forKids = (p: Pick<Product, "type" | "category">) =>
  p.category === "crib" || KIDS.test(p.type ?? "")

export const IKEA: Product[] = (data as unknown as Entry[]).map((p) => ({
  ...p,
  rooms: ROOM_TYPES.filter(
    (r) =>
      ROOM_CATEGORIES[r].includes(p.category) &&
      isOutdoorRoom(r) === Boolean(p.outdoor) &&
      (!forKids(p) || YOUNG.includes(r))
  ),
}))

registerProducts(IKEA)

const byCategory = new Map<Category, Product[]>()
for (const p of IKEA)
  byCategory.set(p.category, [...(byCategory.get(p.category) ?? []), p])

export function poolForRoom(room: RoomType) {
  return ROOM_CATEGORIES[room].flatMap((c) => {
    const ikea = byCategory.get(c)?.filter((p) => p.rooms.includes(room))
    return ikea?.length ? ikea : CATALOG.filter((p) => p.category === c)
  })
}

export function productsFor(items: PickedItem[]) {
  return items
    .map((i) => PRODUCTS.get(i.productId))
    .filter((p): p is Product => Boolean(p))
}

const FOCUS_HINTS: [RegExp, Category[]][] = [
  [/movie|gaming|tv/, ["media", "tv", "audio", "sofa", "lamp-floor"]],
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
    ["shelving", "armchair", "lamp-floor", "plant", "audio", "ottoman"],
  ],
  [
    /work|focus|call|creative|homework|paper|files|sketch/,
    ["desk", "desk-chair", "lamp-table", "shelving", "computer"],
  ],
  [
    /sleep|rest|nap|calm|night/,
    ["nightstand", "lamp-table", "rug", "wardrobe", "lamp-wall"],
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
      "bench",
    ],
  ],
  [/kid|play|sleepover/, ["rug", "shelving", "bench", "desk", "desk-chair"]],
  [
    /cook|coffee|breakfast|eat/,
    [
      "counter",
      "upper-cabinet",
      "appliance",
      "bar",
      "bar-stool",
      "hood",
      "dining-table",
    ],
  ],
  [/spa|soak/, ["bathtub", "plant", "rug", "bath-storage"]],
  [
    /laundry|fold|dry|sort/,
    ["laundry", "counter", "shelving", "upper-cabinet"],
  ],
  [/feed|chang|diaper/, ["armchair", "dresser", "ottoman", "lamp-floor"]],
  [
    /impression|welcome|keys|mail|bags|family drop|narrow/,
    ["mirror", "coat-rack", "side-table", "lamp-table", "shoe-storage", "rug"],
  ],
  [
    /ready|boutique|accessor|display|glass/,
    [
      "mirror",
      "ottoman",
      "bench",
      "dresser",
      "lamp-floor",
      "sideboard",
      "shelving",
    ],
  ],
]

function focusCategories(a: Answers) {
  const text = `${a.focus} ${a.notes ?? ""}`.toLowerCase()
  return new Set(
    FOCUS_HINTS.filter(([re]) => re.test(text)).flatMap(([, c]) => c)
  )
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ]

function colorAffinity(p: Product, palette: Palette) {
  if (!p.colors?.length) return 0.5
  const targets = [
    palette.fabric,
    palette.wood,
    palette.accent,
    palette.linen,
    palette.floor,
  ]
  const best = Math.min(
    ...p.colors.flatMap((c) =>
      targets.map((t) => {
        const [a, b] = [rgb(c), rgb(t)]
        return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
      })
    )
  )
  return 1 - best / 441
}

function priceRank(p: Product, peers: Product[]) {
  const prices = peers.map((q) => q.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  return max === min ? 0.5 : (p.price - min) / (max - min)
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

function scoreProducts(a: Answers, pool: Product[], jitter: number): Scored[] {
  const palette = (PALETTES[a.palette] ?? PALETTES.oat).colors
  const room = ROOMS[a.room]
  const notes = new Set(tokens(a.notes ?? ""))
  const peers = new Map<Category, Product[]>()
  for (const p of pool)
    peers.set(p.category, [...(peers.get(p.category) ?? []), p])
  const sign = { lean: -1, balanced: 0, splurge: 1 }[a.budget]
  return pool.map((p) => {
    const rank = priceRank(p, peers.get(p.category)!)
    const affinity = colorAffinity(p, palette)
    const style =
      p.styles[0] === a.style ? 1 : p.styles.includes(a.style) ? 0.7 : 0
    const budget =
      sign === 0 ? -Math.abs(rank - 0.5) * 0.4 : (rank * 2 - 1) * sign * 0.45
    const rating = p.rating
      ? (p.rating.value - 3.8) * 0.2 + Math.log10(p.rating.count + 1) * 0.06
      : 0
    const words = tokens(
      `${p.name} ${p.type ?? ""} ${p.description} ${p.materials.join(" ")}`
    )
    const hits = words.filter((w) => notes.has(w)).length
    const w = (p.dims?.w ?? 0) / 200
    const fits = w <= Math.max(room.w, room.d) - 0.2 ? 0 : -5
    const area = (w * (p.dims?.d ?? 0)) / 200 / (room.w * room.d)
    const young = YOUNG.includes(a.room) && forKids(p) ? 0.6 : 0
    const bulky =
      ["sofa", "wardrobe", "shelving", "bed"].includes(p.category) &&
      w > room.w * 0.4
        ? -1
        : 0
    const rugFit =
      p.category !== "rug" ? 0 : area > 0.3 ? -1.5 : area < 0.03 ? -0.4 : 0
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
        fits +
        rugFit +
        young +
        bulky +
        Math.random() * jitter,
    }
  })
}

export function shortlist(a: Answers, perCategory: number, jitter = 0.1) {
  const scored = scoreProducts(a, poolForRoom(a.room), jitter)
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

function reasonFor(s: Scored, a: Answers, boosted: Set<Category>) {
  const { p, rank, affinity } = s
  const kind = (p.type ?? p.category).toLowerCase()
  const style = styleLabel(a.style)
  const fit = p.styles.includes(a.style)
    ? `${style} through and through`
    : `quiet enough to sit in a ${style.toLowerCase()} room`
  const made = p.materials.length
    ? ` in ${p.materials.slice(0, 2).join(" and ")}`
    : ""
  const price =
    a.budget === "lean" && rank < 0.35
      ? `one of the most affordable picks at ${money(p.price)}`
      : a.budget === "splurge" && rank > 0.6
        ? `a statement piece at ${money(p.price)}`
        : `${money(p.price)}, sensibly priced for a ${a.budget} budget`
  const extras = [
    affinity > 0.82 ? "its colour picks up your palette" : "",
    boosted.has(p.category) ? `it earns its place for ${a.focus}` : "",
  ].filter(Boolean)
  return `${/^[aeiou]/.test(kind) ? "An" : "A"} ${kind}${made}, ${fit}; ${price}${extras.length ? `, and ${extras.join(" and ")}` : ""}.`
}

export async function recommendInstant(
  answers: Answers,
  model: string
): Promise<Design> {
  const started = Date.now()
  const pool = poolForRoom(answers.room)
  const scored = scoreProducts(answers, pool, 0.45)
  const boosted = focusCategories(answers)
  const order = ROOM_CATEGORIES[answers.room]
  const essential = new Set(ESSENTIALS[answers.room].flat())
  const notes = (answers.notes ?? "").toLowerCase()
  const catScore = new Map(
    order.map((c, i) => [
      c,
      (essential.has(c) ? 2 : 0) +
        (1 - i / order.length) +
        (boosted.has(c) ? 0.7 : 0) +
        (notes.includes(c.replace("-", " ")) ? 1.2 : 0) +
        Math.random() * 0.6,
    ])
  )
  const groups = new Map<Category, Scored[]>()
  for (const s of scored)
    groups.set(s.p.category, [...(groups.get(s.p.category) ?? []), s])
  for (const list of groups.values()) list.sort((x, y) => y.score - x.score)
  const cats = [...groups.keys()].sort(
    (x, y) => catScore.get(y)! - catScore.get(x)!
  )
  const primary = cats.map((c) => groups.get(c)![0])
  const fallback = cats.flatMap((c) => groups.get(c)!.slice(1))
  const chosen = selectItems(answers.room, primary, fallback, MAX_ITEMS)
  const palette = PALETTES[answers.palette] ?? PALETTES.oat
  const items: PickedItem[] = chosen.map((s) => ({
    productId: s.p.id,
    score: Math.round(s.score * 1000) / 1000,
    reason: reasonFor(s, answers, boosted),
  }))
  return {
    title: `${palette.label} ${styleLabel(answers.style)}`,
    summary: `Scored ${pool.length.toLocaleString("en-US")} IKEA pieces for a ${roomLabel(answers.room).toLowerCase()} on style, palette, budget, ratings and how you'll use it, then took the best piece for each role.`,
    palette: palette.colors,
    lighting: answers.lighting,
    items,
    engine: { mode: "instant", model, ms: Date.now() - started },
  }
}
