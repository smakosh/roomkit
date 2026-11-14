import { CATALOG, PRODUCTS, SPRITES } from "./catalog"
import type {
  Category,
  PickedItem,
  PlacedOverride,
  Product,
  RoomType,
} from "./types"

export const WALL_H = 1.29
export const FLOOR_Y = 0.05

type Wall = "R" | "L"
type Variant = "z" | "x" | "nz" | "nx"

export interface RoomSpec {
  w: number
  d: number
  windows: { wall: Wall; index: number; sprite: string }[]
  door?: { wall: Wall; index: number }
  outdoor?: { floor: string; fence: string; building?: Wall }
}

export const ROOMS: Record<RoomType, RoomSpec> = {
  living: {
    w: 3,
    d: 3,
    windows: [
      { wall: "R", index: 1, sprite: "wallWindow" },
      { wall: "L", index: 0, sprite: "wallWindowSlide" },
    ],
    door: { wall: "L", index: 2 },
  },
  bedroom: {
    w: 3,
    d: 3,
    windows: [{ wall: "L", index: 1, sprite: "wallWindow" }],
    door: { wall: "L", index: 2 },
  },
  kitchen: {
    w: 3,
    d: 3,
    windows: [{ wall: "R", index: 1, sprite: "wallWindowSlide" }],
    door: { wall: "L", index: 2 },
  },
  bathroom: {
    w: 3,
    d: 2,
    windows: [{ wall: "R", index: 0, sprite: "wallWindowSlide" }],
    door: { wall: "L", index: 1 },
  },
  dining: {
    w: 3,
    d: 3,
    windows: [
      { wall: "R", index: 1, sprite: "wallWindow" },
      { wall: "L", index: 0, sprite: "wallWindow" },
    ],
    door: { wall: "L", index: 2 },
  },
  office: {
    w: 3,
    d: 3,
    windows: [{ wall: "R", index: 2, sprite: "wallWindowSlide" }],
    door: { wall: "L", index: 2 },
  },
  kids: {
    w: 3,
    d: 3,
    windows: [{ wall: "L", index: 0, sprite: "wallWindow" }],
    door: { wall: "L", index: 2 },
  },
  nursery: {
    w: 3,
    d: 2,
    windows: [{ wall: "L", index: 0, sprite: "wallWindow" }],
    door: { wall: "L", index: 1 },
  },
  entryway: {
    w: 3,
    d: 2,
    windows: [],
    door: { wall: "L", index: 1 },
  },
  laundry: {
    w: 3,
    d: 2,
    windows: [{ wall: "L", index: 0, sprite: "wallWindowSlide" }],
    door: { wall: "L", index: 1 },
  },
  studio: {
    w: 4,
    d: 3,
    windows: [
      { wall: "R", index: 1, sprite: "wallWindow" },
      { wall: "R", index: 3, sprite: "wallWindowSlide" },
    ],
    door: { wall: "L", index: 2 },
  },
  closet: {
    w: 3,
    d: 2,
    windows: [],
    door: { wall: "L", index: 1 },
  },
  balcony: {
    w: 3,
    d: 2,
    windows: [{ wall: "R", index: 0, sprite: "wallWindowSlide" }],
    door: { wall: "R", index: 2 },
    outdoor: { floor: "floorFull", fence: "wallHalf", building: "R" },
  },
  garden: {
    w: 4,
    d: 3,
    windows: [],
    outdoor: { floor: "ground_grass", fence: "fence_planks" },
  },
}

export type Layer = "floor" | "wall" | "rug" | "item"
export type LightKind = "floor" | "table" | "ceiling" | "wall" | "window"

export interface Placed {
  key: string
  symbol: string
  productId?: string
  fixture?: boolean
  layer: Layer
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  light?: LightKind
}

interface Box {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
}

export function sizeOf(symbol: string): [number, number, number] {
  const s = SPRITES[symbol]?.size
  if (!s) throw new Error(`Unknown sprite symbol ${symbol}`)
  return [s[0], s[1], s[2]]
}

const hasSymbol = (symbol: string) => Boolean(SPRITES[symbol])

const boxOf = (p: Pick<Placed, "x" | "y" | "z" | "w" | "h" | "d">): Box => ({
  x0: p.x,
  x1: p.x + p.w,
  y0: p.y,
  y1: p.y + p.h,
  z0: p.z,
  z1: p.z + p.d,
})

const EPS = 0.005
const overlaps = (a: Box, b: Box) =>
  a.x0 < b.x1 - EPS &&
  b.x0 < a.x1 - EPS &&
  a.z0 < b.z1 - EPS &&
  b.z0 < a.z1 - EPS &&
  a.y0 < b.y1 - EPS &&
  b.y0 < a.y1 - EPS

export type WallRole =
  | { kind: "anchor"; wall: Wall }
  | { kind: "end"; wall: Wall }
  | { kind: "flank"; partners: Category[] }
  | { kind: "run" }
  | { kind: "corner"; partners?: Category[] }
  | { kind: "free" }

export const ROLE: Partial<Record<Category, WallRole>> = {
  sofa: { kind: "anchor", wall: "R" },
  bed: { kind: "anchor", wall: "R" },
  media: { kind: "anchor", wall: "L" },
  sideboard: { kind: "anchor", wall: "L" },
  crib: { kind: "anchor", wall: "R" },
  dresser: { kind: "free" },
  "shoe-storage": { kind: "anchor", wall: "R" },
  desk: { kind: "anchor", wall: "L" },
  sink: { kind: "anchor", wall: "R" },
  vanity: { kind: "anchor", wall: "L" },
  bathtub: { kind: "end", wall: "R" },
  stove: { kind: "run" },
  fridge: { kind: "run" },
  counter: { kind: "run" },
  toilet: { kind: "flank", partners: ["vanity", "bathtub"] },
  nightstand: { kind: "flank", partners: ["bed"] },
  "side-table": {
    kind: "flank",
    partners: ["sofa", "bed", "armchair", "desk"],
  },
  "lamp-floor": {
    kind: "flank",
    partners: ["armchair", "sofa", "bed", "desk"],
  },
  audio: { kind: "flank", partners: ["media"] },
  armchair: { kind: "corner", partners: ["lamp-floor", "shelving"] },
  lounger: { kind: "corner", partners: ["side-table", "plant"] },
  plant: { kind: "corner" },
  "coat-rack": { kind: "corner" },
  shower: { kind: "corner" },
  bin: { kind: "corner", partners: ["counter", "sink", "toilet"] },
  wardrobe: { kind: "free" },
  shelving: { kind: "free" },
  laundry: { kind: "free" },
  "bath-storage": { kind: "free" },
  bench: { kind: "free" },
}

export const ORDER: Category[] = [
  "bed",
  "crib",
  "sofa",
  "sink",
  "vanity",
  "bathtub",
  "shower",
  "media",
  "sideboard",
  "desk",
  "stove",
  "fridge",
  "counter",
  "toilet",
  "wardrobe",
  "dresser",
  "shoe-storage",
  "nightstand",
  "side-table",
  "shelving",
  "laundry",
  "armchair",
  "lounger",
  "lamp-floor",
  "audio",
  "bench",
  "plant",
  "coat-rack",
  "bin",
  "dining-table",
  "bar",
  "coffee-table",
  "ottoman",
  "desk-chair",
  "dining-chair",
  "bar-stool",
  "mirror",
  "bath-storage",
  "hood",
  "upper-cabinet",
  "lamp-wall",
  "tv",
  "computer",
  "lamp-table",
  "appliance",
  "decor",
  "lamp-ceiling",
  "rug",
]

const FIXTURE_FOR: Partial<Record<Category, string>> = {
  media: "cabinetTelevision",
  "side-table": "sideTable",
  nightstand: "cabinetBedDrawer",
  desk: "desk",
  counter: "kitchenCabinetDrawer",
  vanity: "bathroomSinkSquare",
  "dining-table": "table",
  bar: "kitchenBar",
  stove: "kitchenStoveElectric",
}

const LIGHT_OF: Partial<Record<Category, LightKind>> = {
  "lamp-floor": "floor",
  "lamp-table": "table",
  "lamp-ceiling": "ceiling",
  "lamp-wall": "wall",
}

class Composer {
  placed: Placed[] = []
  obstacles: Box[] = []
  avoidWindow = new Set<Category>()
  private seq = 0

  constructor(
    readonly room: RoomType,
    readonly spec: RoomSpec
  ) {
    this.buildShell()
    for (const [symbol, x, z] of DRESSING[room] ?? [])
      this.placeAt(null, symbol, x, FLOOR_Y, z, { fixture: true })
  }

  private buildShell() {
    const { w, d, windows, door, outdoor } = this.spec
    const floorSymbol = outdoor?.floor ?? "floorFull"
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) {
        const [sw, sh, sd] = sizeOf(floorSymbol)
        this.placed.push({
          key: `floor-${i}-${j}`,
          symbol: floorSymbol,
          layer: "floor",
          x: i,
          y: 0,
          z: j,
          w: sw,
          h: sh,
          d: sd,
        })
      }
    const panelSprite = (wall: Wall, i: number) => {
      if (outdoor && outdoor.building !== wall) return outdoor.fence
      const win = windows.find((wn) => wn.wall === wall && wn.index === i)
      if (win) return win.sprite
      if (door && door.wall === wall && door.index === i) return "wallDoorway"
      return "wall"
    }
    for (let i = 0; i < w; i++) {
      const sprite = panelSprite("R", i)
      const symbol = `${sprite}-z`
      const [sw, sh, sd] = sizeOf(symbol)
      this.placed.push({
        key: `wallR-${i}`,
        symbol,
        layer: "wall",
        x: i,
        y: FLOOR_Y,
        z: -sd,
        w: sw,
        h: sh,
        d: sd,
        light: sprite.startsWith("wallWindow") ? "window" : undefined,
      })
    }
    for (let j = 0; j < d; j++) {
      const sprite = panelSprite("L", j)
      const symbol = `${sprite}-x`
      const [sw, sh, sd] = sizeOf(symbol)
      this.placed.push({
        key: `wallL-${j}`,
        symbol,
        layer: "wall",
        x: -sw,
        y: FLOOR_Y,
        z: j,
        w: sw,
        h: sh,
        d: sd,
        light: sprite.startsWith("wallWindow") ? "window" : undefined,
      })
    }
    for (const win of windows) {
      const t0 = win.index + 0.24
      const t1 = win.index + 0.76
      this.obstacles.push(
        win.wall === "R"
          ? {
              x0: t0,
              x1: t1,
              y0: FLOOR_Y + 0.5,
              y1: FLOOR_Y + 1.1,
              z0: 0,
              z1: 0.3,
            }
          : {
              x0: 0,
              x1: 0.3,
              y0: FLOOR_Y + 0.5,
              y1: FLOOR_Y + 1.1,
              z0: t0,
              z1: t1,
            }
      )
    }
    if (door) {
      const t0 = door.index + 0.2
      const t1 = door.index + 0.8
      this.obstacles.push(
        door.wall === "R"
          ? { x0: t0, x1: t1, y0: 0, y1: WALL_H, z0: 0, z1: 0.55 }
          : { x0: 0, x1: 0.55, y0: 0, y1: WALL_H, z0: t0, z1: t1 }
      )
    }
  }

  fits(box: Box, ignore: Placed[] = []) {
    if (
      box.x0 < -EPS ||
      box.z0 < -EPS ||
      box.x1 > this.spec.w + EPS ||
      box.z1 > this.spec.d + EPS
    )
      return false
    if (box.y1 > FLOOR_Y + WALL_H + EPS) return false
    if (this.obstacles.some((o) => overlaps(o, box))) return false
    return !this.placed.some(
      (p) =>
        p.layer === "item" && !ignore.includes(p) && overlaps(boxOf(p), box)
    )
  }

  add(p: Omit<Placed, "key">) {
    const placed = { ...p, key: `${p.symbol}-${this.seq++}` }
    this.placed.push(placed)
    return placed
  }

  items(cat?: Category) {
    return this.placed.filter(
      (p) => p.layer === "item" && (!cat || categoryOf(p) === cat)
    )
  }

  wallOf(p: Placed): Wall {
    return p.symbol.endsWith("-x") || p.symbol.endsWith("-nx") ? "L" : "R"
  }

  wallCandidates(sprite: string) {
    const out: {
      wall: Wall
      t: number
      box: Box
      symbol: string
      size: [number, number, number]
    }[] = []
    for (const wall of ["R", "L"] as Wall[]) {
      const symbol = `${sprite}-${wall === "R" ? "z" : "x"}`
      const size = sizeOf(symbol)
      const along = wall === "R" ? size[0] : size[2]
      const len = wall === "R" ? this.spec.w : this.spec.d
      for (let t = 0; t <= len - along + EPS; t += 0.025) {
        const box: Box =
          wall === "R"
            ? {
                x0: t,
                x1: t + size[0],
                y0: FLOOR_Y,
                y1: FLOOR_Y + size[1],
                z0: 0,
                z1: size[2],
              }
            : {
                x0: 0,
                x1: size[0],
                y0: FLOOR_Y,
                y1: FLOOR_Y + size[1],
                z0: t,
                z1: t + size[2],
              }
        if (this.fits(box)) out.push({ wall, t, box, symbol, size })
      }
    }
    return out
  }

  alongSpan(p: Placed): [Wall, number, number] {
    const wall = this.wallOf(p)
    return wall === "R" ? [wall, p.x, p.x + p.w] : [wall, p.z, p.z + p.d]
  }

  placeOnWall(product: Product, role: WallRole, fixture = false) {
    const cands = this.wallCandidates(product.sprite)
    if (!cands.length) return null
    const partnersOf = (cats: Category[]) => cats.flatMap((c) => this.items(c))
    const gapTo = (c: (typeof cands)[number], p: Placed) => {
      const [wall, a0, a1] = this.alongSpan(p)
      const along = c.wall === "R" ? c.size[0] : c.size[2]
      if (wall !== c.wall) {
        const cx = (c.box.x0 + c.box.x1) / 2
        const cz = (c.box.z0 + c.box.z1) / 2
        const px = p.x + p.w / 2
        const pz = p.z + p.d / 2
        return 1.2 + Math.hypot(cx - px, cz - pz)
      }
      return Math.max(0, a0 - (c.t + along), c.t - a1)
    }
    const nearestGap = (c: (typeof cands)[number], list: Placed[]) =>
      list.length ? Math.min(...list.map((p) => gapTo(c, p))) : Infinity
    const len = (w: Wall) => (w === "R" ? this.spec.w : this.spec.d)
    const score = (c: (typeof cands)[number]) => {
      const along = c.wall === "R" ? c.size[0] : c.size[2]
      const mid = c.t + along / 2
      const endDist = Math.min(c.t, len(c.wall) - (c.t + along))
      switch (role.kind) {
        case "anchor":
          return (
            -Math.abs(mid - len(c.wall) / 2) - (c.wall === role.wall ? 0 : 0.8)
          )
        case "end":
          return -(len(c.wall) - c.t - along) - (c.wall === role.wall ? 0 : 0.8)
        case "flank": {
          const g = nearestGap(c, partnersOf(role.partners))
          return Number.isFinite(g) ? -g - endDist * 0.05 : -endDist * 0.2
        }
        case "run": {
          const run = [
            ...this.items("stove"),
            ...this.items("sink"),
            ...this.items("fridge"),
            ...this.items("counter"),
          ]
          const g = nearestGap(c, run)
          return Number.isFinite(g)
            ? -g - (c.wall === "R" ? 0 : 0.3)
            : -Math.abs(mid - len(c.wall) / 2)
        }
        case "corner": {
          const g = role.partners
            ? nearestGap(c, partnersOf(role.partners))
            : Infinity
          return (
            -endDist * 0.6 -
            (Number.isFinite(g) ? g * 0.8 : 0) +
            Math.min(0.6, nearestGap(c, this.items())) * 0.4
          )
        }
        case "free": {
          const g = nearestGap(c, this.items())
          return Math.min(g, 0.8) - endDist * 0.05
        }
      }
    }
    let best = cands[0]
    let bestScore = -Infinity
    const underWindow = (c: (typeof cands)[number]) => {
      const along = c.wall === "R" ? c.size[0] : c.size[2]
      return this.spec.windows.some(
        (w) =>
          w.wall === c.wall &&
          c.t < w.index + 0.76 &&
          c.t + along > w.index + 0.24
      )
    }
    const avoid = this.avoidWindow.has(product.category)
    for (const c of cands) {
      const s = score(c) - (avoid && underWindow(c) ? 3 : 0)
      if (s > bestScore) {
        bestScore = s
        best = c
      }
    }
    return this.add({
      symbol: best.symbol,
      productId: fixture ? undefined : product.id,
      fixture,
      layer: "item",
      x: best.box.x0,
      y: FLOOR_Y,
      z: best.box.z0,
      w: best.size[0],
      h: best.size[1],
      d: best.size[2],
      light: LIGHT_OF[product.category],
    })
  }

  placeAt(
    product: Product | null,
    symbol: string,
    x: number,
    y: number,
    z: number,
    opts: {
      fixture?: boolean
      check?: boolean
      ignore?: Placed[]
      layer?: Layer
    } = {}
  ) {
    const [w, h, d] = sizeOf(symbol)
    const box = { x0: x, x1: x + w, y0: y, y1: y + h, z0: z, z1: z + d }
    if (opts.check !== false && !this.fits(box, opts.ignore)) return null
    return this.add({
      symbol,
      productId: product && !opts.fixture ? product.id : undefined,
      fixture: opts.fixture,
      layer: opts.layer ?? "item",
      x,
      y,
      z,
      w,
      h,
      d,
      light: product ? LIGHT_OF[product.category] : undefined,
    })
  }

  searchFloor(product: Product, symbol: string, cx: number, cz: number) {
    const [w, , d] = sizeOf(symbol)
    for (let r = 0; r <= 2; r += 0.05)
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2
        const x = cx + Math.cos(ang) * r - w / 2
        const z = cz + Math.sin(ang) * r - d / 2
        const placed = this.placeAt(product, symbol, x, FLOOR_Y, z)
        if (placed) return placed
        if (r === 0) break
      }
    return null
  }
}

function categoryOf(p: Placed): Category | undefined {
  const base = p.symbol.replace(/-(z|x|nz|nx)$/, "")
  return PRODUCTS.get(base)?.category ?? FIXTURE_CATEGORY[base]
}

const FIXTURE_CATEGORY: Record<string, Category> = {
  kitchenCabinet: "counter",
}

function defaultProduct(room: RoomType, category: Category) {
  const id = FIXTURE_FOR[category]
  if (id && PRODUCTS.get(id)) return PRODUCTS.get(id)!
  return (
    CATALOG.find((p) => p.category === category && p.rooms.includes(room)) ??
    CATALOG.find((p) => p.category === category)
  )
}

type Facing = "+z" | "+x" | "-z" | "-x"

function facingOf(p: Placed): Facing {
  const v = p.symbol.match(/-(z|x|nz|nx)$/)?.[1]
  return v === "x" ? "+x" : v === "nz" ? "-z" : v === "nx" ? "-x" : "+z"
}

const floating = (p: Placed) => p.x > 0.05 && p.z > 0.05

const VIEWING_GAP = 1.1

function frontVariant(wall: Wall, facingWall: boolean): Variant {
  if (wall === "R") return facingWall ? "nz" : "z"
  return facingWall ? "nx" : "x"
}

function variantSymbol(sprite: string, v: Variant) {
  const s = `${sprite}-${v}`
  if (hasSymbol(s)) return s
  return `${sprite}-${v.replace("n", "")}`
}

export interface Composition {
  spec: RoomSpec
  placed: Placed[]
  missing: string[]
}

export function composeRoom(room: RoomType, picks: PickedItem[]): Composition {
  const spec = ROOMS[room]
  const c = new Composer(room, spec)
  const picked = picks
    .map((p) => PRODUCTS.get(p.productId))
    .filter((p): p is Product => Boolean(p))
  const missing: string[] = []
  const cats = new Set(picked.map((p) => p.category))
  const screenHost =
    cats.has("tv") && cats.has("sofa")
      ? (["media", "side-table"] as Category[]).find((h) => cats.has(h))
      : undefined
  const rank = (cat: Category) =>
    cat === screenHost ? ORDER.indexOf("sofa") - 0.5 : ORDER.indexOf(cat)
  const products = picked.sort((a, b) => rank(a.category) - rank(b.category))
  const roleOf = (cat: Category): WallRole =>
    cat === screenHost ? ROLE.media! : (ROLE[cat] ?? { kind: "free" })
  if (cats.has("hood")) c.avoidWindow.add("stove")
  if (cats.has("mirror")) c.avoidWindow.add("vanity")
  if (cats.has("bath-storage")) c.avoidWindow.add("toilet")
  for (const p of products)
    if (p.placement === "surface") p.hosts?.forEach((h) => c.avoidWindow.add(h))

  const ensureHost = (cats: Category[], fresh = false): Placed | null => {
    const existing = cats.flatMap((cat) => c.items(cat))
    if (existing.length && !fresh) return existing[0]
    for (const cat of cats) {
      const host = defaultProduct(room, cat)
      if (!host) continue
      const role = ROLE[cat] ?? { kind: "free" as const }
      const placed =
        host.placement === "center"
          ? placeCenter(host, true)
          : c.placeOnWall(host, role, true)
      if (placed) return placed
    }
    return null
  }

  const placeCenter = (p: Product, fixture = false): Placed | null => {
    const opts = { fixture }
    if (p.category === "coffee-table" || p.category === "ottoman") {
      const anchor = c.items("sofa")[0] ?? c.items("armchair")[0]
      if (anchor) {
        const facing = facingOf(anchor)
        const sym = variantSymbol(p.sprite, facing.endsWith("z") ? "z" : "x")
        const [w, , d] = sizeOf(sym)
        const gap = p.category === "ottoman" ? 0.7 : 0.16
        const cx = anchor.x + anchor.w / 2 - w / 2
        const cz = anchor.z + anchor.d / 2 - d / 2
        const [x, z] =
          facing === "+z"
            ? [cx, anchor.z + anchor.d + gap]
            : facing === "-z"
              ? [cx, anchor.z - gap - d]
              : facing === "+x"
                ? [anchor.x + anchor.w + gap, cz]
                : [anchor.x - gap - w, cz]
        const placed = c.placeAt(p, sym, x, FLOOR_Y, z, opts)
        if (placed) return placed
        return c.searchFloor(p, sym, x + w / 2, z + d / 2)
      }
    }
    if (p.category === "bar") {
      const sym = variantSymbol(p.sprite, "z")
      const [w] = sizeOf(sym)
      const x = spec.w / 2 - w / 2
      return (
        c.placeAt(p, sym, x, FLOOR_Y, 1.05, opts) ??
        c.searchFloor(p, sym, spec.w / 2, 1.3)
      )
    }
    if (p.category === "dining-table") {
      const sym = variantSymbol(p.sprite, "z")
      return c.searchFloor(p, sym, spec.w / 2 + 0.15, spec.d / 2 + 0.35)
    }
    const sym = variantSymbol(p.sprite, "z")
    return c.searchFloor(p, sym, spec.w / 2, spec.d / 2)
  }

  const placeFront = (p: Product) => {
    if (p.category === "desk-chair") {
      const desk = ensureHost(["desk"])
      if (!desk) return null
      const wall = c.wallOf(desk)
      const sym = variantSymbol(p.sprite, frontVariant(wall, true))
      const [w, , d] = sizeOf(sym)
      const x =
        wall === "R" ? desk.x + desk.w / 2 - w / 2 : desk.x + desk.w - 0.12
      const z =
        wall === "R" ? desk.z + desk.d - 0.12 : desk.z + desk.d / 2 - d / 2
      return c.placeAt(p, sym, x, FLOOR_Y, z, { check: false })
    }
    if (p.category === "bench") {
      const bed = ensureHost(["bed"])
      if (!bed) return null
      const wall = c.wallOf(bed)
      const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
      const [w, , d] = sizeOf(sym)
      const x = wall === "R" ? bed.x + bed.w / 2 - w / 2 : bed.x + bed.w + 0.03
      const z = wall === "R" ? bed.z + bed.d + 0.03 : bed.z + bed.d / 2 - d / 2
      return (
        c.placeAt(p, sym, x, FLOOR_Y, z) ?? c.placeOnWall(p, { kind: "free" })
      )
    }
    if (p.category === "dining-chair") {
      const table = ensureHost(["dining-table"])
      if (!table) return null
      const first: Placed[] = []
      const along = table.w >= table.d
      const count = Math.max(
        1,
        Math.min(2, Math.floor((along ? table.w : table.d) / 0.3))
      )
      for (const side of [1, -1]) {
        for (let i = 0; i < count; i++) {
          const frac = (i + 0.5) / count
          const v: Variant = along
            ? side === 1
              ? "nz"
              : "z"
            : side === 1
              ? "nx"
              : "x"
          const sym = variantSymbol(p.sprite, v)
          const [w, , d] = sizeOf(sym)
          const x = along
            ? table.x + table.w * frac - w / 2
            : side === 1
              ? table.x + table.w - 0.06
              : table.x - w + 0.06
          const z = along
            ? side === 1
              ? table.z + table.d - 0.06
              : table.z - d + 0.06
            : table.z + table.d * frac - d / 2
          const placed = c.placeAt(p, sym, x, FLOOR_Y, z, { ignore: [table] })
          if (placed) first.push(placed)
        }
      }
      return first[0] ?? null
    }
    if (p.category === "bar-stool") {
      const bar = ensureHost(["bar"])
      if (!bar) return null
      const sym = variantSymbol(p.sprite, "nz")
      const [w] = sizeOf(sym)
      const placedAll: Placed[] = []
      const n = Math.max(1, Math.floor(bar.w / 0.22))
      for (let i = 0; i < Math.min(n, 3); i++) {
        const x = bar.x + (bar.w * (i + 0.5)) / Math.min(n, 3) - w / 2
        const placed = c.placeAt(p, sym, x, FLOOR_Y, bar.z + bar.d - 0.05, {
          ignore: [bar],
        })
        if (placed) placedAll.push(placed)
      }
      return placedAll[0] ?? null
    }
    return c.placeOnWall(p, { kind: "free" })
  }

  const surfaceHeight = (host: Placed) => {
    const cat = categoryOf(host)
    if (cat === "sofa" || cat === "bed") return host.h * 0.62
    if (cat === "sink") return 0.45
    return host.h
  }

  const placeSurface = (p: Product) => {
    const hosts = p.hosts ?? ["side-table"]
    const tryHost = (host: Placed) => {
      const wall = c.wallOf(host)
      const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
      const [w, h, d] = sizeOf(sym)
      const y = host.y + surfaceHeight(host)
      const x0 = host.x + host.w / 2 - w / 2
      const z0 = host.z + host.d / 2 - d / 2
      for (const o of [0, -0.12, 0.12, -0.2, 0.2]) {
        const x = wall === "R" ? x0 + o : Math.max(x0, host.x)
        const z = wall === "R" ? Math.max(z0, host.z) : z0 + o
        const top = { x0: x, x1: x + w, y0: y, y1: y + h, z0: z, z1: z + d }
        const overhang = (item: number, surface: number) =>
          Math.min(0.12, Math.max(0.02, item - surface + 0.02))
        const tx = wall === "L" ? overhang(w, host.w) : 0.02
        const tz = wall === "R" ? overhang(d, host.d) : 0.02
        if (
          x < host.x - tx ||
          x + w > host.x + host.w + tx ||
          z < host.z - tz ||
          z + d > host.z + host.d + tz
        )
          continue
        if (
          c.placed.some(
            (q) => q !== host && q.layer === "item" && overlaps(boxOf(q), top)
          )
        )
          continue
        if (c.obstacles.some((o) => overlaps(o, top))) continue
        return c.placeAt(p, sym, x, y, z, { check: false })
      }
      return null
    }
    for (const host of hosts.flatMap((cat) => c.items(cat))) {
      const placed = tryHost(host)
      if (placed) return placed
    }
    const fresh = ensureHost(hosts, true)
    return fresh ? tryHost(fresh) : null
  }

  const placeWallMount = (p: Product) => {
    const mountOn = (host: Placed, y: number) => {
      const wall = c.wallOf(host)
      const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
      const [w, , d] = sizeOf(sym)
      const x = wall === "R" ? host.x + host.w / 2 - w / 2 : 0
      const z = wall === "R" ? 0 : host.z + host.d / 2 - d / 2
      return c.placeAt(p, sym, x, y, z)
    }
    if (p.category === "mirror") {
      const vanity =
        room === "bathroom" ? ensureHost(["vanity"]) : c.items("vanity")[0]
      if (vanity) return mountOn(vanity, vanity.y + vanity.h + 0.06)
    }
    if (p.category === "hood") {
      const stove = ensureHost(["stove"])
      if (stove) return mountOn(stove, FLOOR_Y + 0.72)
    }
    if (p.category === "upper-cabinet") {
      const hosts = [...c.items("counter"), ...c.items("sink")]
      let first: Placed | null = null
      for (const host of hosts) {
        const placed = mountOn(host, FLOOR_Y + 0.78)
        if (placed && !first) first = placed
      }
      if (first) return first
    }
    if (p.category === "bath-storage") {
      for (const host of [
        ...c.items("toilet"),
        ...c.items("bathtub"),
        ...c.items("laundry"),
      ]) {
        const placed = mountOn(host, FLOOR_Y + 0.62)
        if (placed) return placed
      }
    }
    if (p.category === "lamp-wall") {
      const target =
        c.items("bed")[0] ??
        c.items("mirror")[0] ??
        c.items("sofa").filter((s) => !floating(s))[0] ??
        c.items("vanity")[0]
      if (target) {
        const wall = c.wallOf(target)
        const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
        const [w, , d] = sizeOf(sym)
        for (const side of [1, -1]) {
          const x =
            wall === "R"
              ? side === 1
                ? target.x + target.w + 0.04
                : target.x - w - 0.04
              : 0
          const z =
            wall === "R"
              ? 0
              : side === 1
                ? target.z + target.d + 0.04
                : target.z - d - 0.04
          const placed = c.placeAt(p, sym, x, FLOOR_Y + 0.62, z)
          if (placed) return placed
        }
      }
    }
    for (const wall of ["R", "L"] as Wall[]) {
      const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
      const [w, h, d] = sizeOf(sym)
      const y = Math.max(
        FLOOR_Y,
        Math.min(FLOOR_Y + 0.62, FLOOR_Y + WALL_H - h - 0.08)
      )
      const len = wall === "R" ? spec.w - w : spec.d - d
      for (let t = 0.2; t < len; t += 0.1) {
        const placed =
          wall === "R" ? c.placeAt(p, sym, t, y, 0) : c.placeAt(p, sym, 0, y, t)
        if (placed) return placed
      }
    }
    return null
  }

  const placeCeiling = (p: Product) => {
    const sym = variantSymbol(p.sprite, "z")
    const [w, h, d] = sizeOf(sym)
    const target =
      c.items("dining-table")[0] ??
      c.items("bar")[0] ??
      c.items("coffee-table")[0] ??
      c.items("bed")[0] ??
      null
    const cx = target ? target.x + target.w / 2 : spec.w / 2
    const cz = target ? target.z + target.d / 2 : spec.d / 2
    return c.placeAt(
      p,
      sym,
      cx - w / 2,
      p.sprite === "ceilingFan" ? FLOOR_Y + WALL_H - h - 0.01 : FLOOR_Y + 0.9,
      cz - d / 2,
      { check: false }
    )
  }

  const placeRug = (p: Product) => {
    const anchor =
      c.items("coffee-table")[0] ??
      c.items("bed")[0] ??
      c.items("dining-table")[0] ??
      c.items("bathtub")[0] ??
      c.items("vanity")[0] ??
      c.items("sofa")[0]
    const wall = anchor ? c.wallOf(anchor) : "R"
    const sym = variantSymbol(p.sprite, wall === "R" ? "z" : "x")
    const [w, , d] = sizeOf(sym)
    let cx = spec.w / 2
    let cz = spec.d / 2
    if (anchor) {
      cx = anchor.x + anchor.w / 2
      cz = anchor.z + anchor.d / 2
      const cat = categoryOf(anchor)
      if (cat === "bed") {
        if (wall === "R") cz = anchor.z + anchor.d * 0.85
        else cx = anchor.x + anchor.w * 0.85
      }
      if (cat === "bathtub" || cat === "vanity") {
        if (wall === "R") cz = anchor.z + anchor.d + d / 2 + 0.03
        else cx = anchor.x + anchor.w + w / 2 + 0.03
      }
    }
    const x = Math.min(Math.max(cx - w / 2, 0.02), spec.w - w - 0.02)
    const z = Math.min(Math.max(cz - d / 2, 0.02), spec.d - d - 0.02)
    return c.placeAt(p, sym, x, FLOOR_Y, z, { check: false, layer: "rug" })
  }

  const placeFacingScreen = (p: Product) => {
    const screen = screenHost ? c.items(screenHost)[0] : undefined
    if (!screen) return null
    const facing = facingOf(screen)
    const sym = variantSymbol(p.sprite, facing === "+x" ? "nx" : "nz")
    const [w, , d] = sizeOf(sym)
    const clamp = (v: number, max: number) => Math.min(Math.max(v, 0.02), max)
    const x = clamp(
      facing === "+x"
        ? screen.x + screen.w + VIEWING_GAP
        : screen.x + screen.w / 2 - w / 2,
      spec.w - w - 0.02
    )
    const z = clamp(
      facing === "+x"
        ? screen.z + screen.d / 2 - d / 2
        : screen.z + screen.d + VIEWING_GAP,
      spec.d - d - 0.02
    )
    return (
      c.placeAt(p, sym, x, FLOOR_Y, z) ??
      c.searchFloor(p, sym, x + w / 2, z + d / 2)
    )
  }

  const placeBeside = (p: Product, anchor: Placed) => {
    const facing = facingOf(anchor)
    const sym = variantSymbol(p.sprite, facing.endsWith("z") ? "z" : "x")
    const [w, , d] = sizeOf(sym)
    const spots = facing.endsWith("x")
      ? [
          [anchor.x + anchor.w - w, anchor.z - d - 0.04],
          [anchor.x + anchor.w - w, anchor.z + anchor.d + 0.04],
        ]
      : [
          [anchor.x - w - 0.04, anchor.z + anchor.d - d],
          [anchor.x + anchor.w + 0.04, anchor.z + anchor.d - d],
        ]
    for (const [x, z] of spots) {
      const placed = c.placeAt(p, sym, x, FLOOR_Y, z)
      if (placed) return placed
    }
    return null
  }

  for (const p of products) {
    let placed: Placed | null = null
    const sofa = c.items("sofa")[0]
    switch (p.placement) {
      case "wall":
      case "corner":
        if (p.category === "sofa" && screenHost) placed = placeFacingScreen(p)
        else if (p.category === "lamp-floor" && sofa && floating(sofa))
          placed = placeBeside(p, sofa)
        placed ??= c.placeOnWall(p, roleOf(p.category))
        break
      case "center":
        placed = p.category === "rug" ? placeRug(p) : placeCenter(p)
        break
      case "front":
        placed = placeFront(p)
        break
      case "surface":
        placed = placeSurface(p)
        break
      case "wallMount":
        placed = placeWallMount(p)
        break
      case "ceiling":
        placed = placeCeiling(p)
        break
    }
    if (!placed) missing.push(p.id)
  }

  if (room === "kitchen") fillCounters(c)

  return { spec, placed: c.placed, missing }
}

const DRESSING: Partial<Record<RoomType, [string, number, number][]>> = {
  garden: [
    ["tree_oak-z", 3.25, 0.05],
    ["plant_bushLarge-z", 0.08, 2.1],
    ["flower_redA-z", 1.3, 0.05],
    ["flower_yellowA-z", 1.75, 0.08],
    ["rock_smallA-z", 0.1, 0.1],
  ],
  balcony: [
    ["pot_small-z", 0.05, 1.55],
    ["flower_purpleA-z", 2.6, 1.6],
  ],
}

export function applyLayout(
  composition: Composition,
  layout?: PlacedOverride[] | null
): Composition {
  if (!layout?.length) return composition
  const byKey = new Map(layout.map((o) => [o.key, o]))
  return {
    ...composition,
    placed: composition.placed.map((p) => {
      const o = byKey.get(p.key)
      return o ? { ...p, ...o } : p
    }),
  }
}

export function layoutDiff(
  original: Composition,
  current: Composition
): PlacedOverride[] {
  const base = new Map(original.placed.map((p) => [p.key, p]))
  return current.placed
    .filter((p) => {
      const o = base.get(p.key)
      return (
        !o ||
        o.symbol !== p.symbol ||
        Math.abs(o.x - p.x) > 1e-6 ||
        Math.abs(o.y - p.y) > 1e-6 ||
        Math.abs(o.z - p.z) > 1e-6
      )
    })
    .map(({ key, symbol, x, y, z, w, h, d }) => ({
      key,
      symbol,
      x,
      y,
      z,
      w,
      h,
      d,
    }))
}

export function carriedBy(host: Placed, all: Placed[]) {
  return all.filter((q) => {
    if (q === host || q.layer !== "item") return false
    const cx = q.x + q.w / 2
    const cz = q.z + q.d / 2
    return (
      q.y >= host.y + 0.01 &&
      q.y <= host.y + host.h + 0.02 &&
      cx >= host.x &&
      cx <= host.x + host.w &&
      cz >= host.z &&
      cz <= host.z + host.d
    )
  })
}

export function hostOf(item: Placed, all: Placed[]) {
  return all.find(
    (h) => h !== item && h.layer === "item" && carriedBy(h, all).includes(item)
  )
}

export function withPiece(
  composition: Composition,
  key: string,
  next: Placed
): Composition {
  const item = composition.placed.find((p) => p.key === key)
  if (!item) return composition
  const carried = carriedBy(item, composition.placed)
  const dx = next.x + next.w / 2 - (item.x + item.w / 2)
  const dz = next.z + next.d / 2 - (item.z + item.d / 2)
  return {
    ...composition,
    placed: composition.placed.map((p) =>
      p.key === key
        ? next
        : carried.includes(p)
          ? {
              ...p,
              x: Math.min(Math.max(p.x + dx, next.x), next.x + next.w - p.w),
              z: Math.min(Math.max(p.z + dz, next.z), next.z + next.d - p.d),
            }
          : p
    ),
  }
}

const VARIANT_ORDER = ["z", "x", "nz", "nx"] as const

export function rotatedPlaced(p: Placed, spec: RoomSpec): Placed | null {
  const m = p.symbol.match(/^(.*)-(z|x|nz|nx)$/)
  if (!m) return null
  const base = m[1]
  const i = VARIANT_ORDER.indexOf(m[2] as (typeof VARIANT_ORDER)[number])
  for (let k = 1; k < 4; k++) {
    const symbol = `${base}-${VARIANT_ORDER[(i + k) % 4]}`
    if (!hasSymbol(symbol)) continue
    const [w, h, d] = sizeOf(symbol)
    const cx = p.x + p.w / 2
    const cz = p.z + p.d / 2
    const clamp = (v: number, max: number) =>
      Math.min(Math.max(v, 0), Math.max(0, max))
    const mounted =
      p.layer === "item" && p.y > FLOOR_Y + 0.01 && (p.z < 0.02 || p.x < 0.02)
    return {
      ...p,
      symbol,
      w,
      h,
      d,
      x: mounted && p.x < 0.02 ? p.x : clamp(cx - w / 2, spec.w - w),
      z: mounted && p.z < 0.02 ? p.z : clamp(cz - d / 2, spec.d - d),
    }
  }
  return null
}

function fillCounters(c: Composer) {
  const run = c.placed.filter((p) => {
    const cat = categoryOf(p)
    return (
      p.layer === "item" &&
      (cat === "sink" ||
        cat === "stove" ||
        cat === "fridge" ||
        cat === "counter")
    )
  })
  if (!run.length) return
  const sym = "kitchenCabinet-z"
  const [w, h, d] = sizeOf(sym)
  for (let x = 0; x + w <= c.spec.w + EPS; x += 0.01) {
    const box = { x0: x, x1: x + w, y0: FLOOR_Y, y1: FLOOR_Y + h, z0: 0, z1: d }
    if (c.fits(box)) {
      c.placeAt(null, sym, x, FLOOR_Y, 0, { fixture: true })
      x += w - 0.01
    }
  }
  const symL = "kitchenCabinet-x"
  const [lw, lh, ld] = sizeOf(symL)
  let count = 0
  for (let z = 0; z + ld <= c.spec.d - 1 + EPS && count < 2; z += 0.01) {
    const box = {
      x0: 0,
      x1: lw,
      y0: FLOOR_Y,
      y1: FLOOR_Y + lh,
      z0: z,
      z1: z + ld,
    }
    if (c.fits(box)) {
      c.placeAt(null, symL, 0, FLOOR_Y, z, { fixture: true })
      z += ld - 0.01
      count++
    }
  }
}

const ISO_X = Math.SQRT1_2
const ISO_Y = 0.5 * Math.SQRT1_2
const ISO_H = Math.cos(Math.PI / 6)

export function screenBounds(b: Box) {
  const xs = [ISO_X * (b.x0 - b.z1), ISO_X * (b.x1 - b.z0)]
  const ys = [
    ISO_Y * (b.x0 + b.z0) - ISO_H * b.y1,
    ISO_Y * (b.x1 + b.z1) - ISO_H * b.y0,
  ]
  return { x0: xs[0], x1: xs[1], y0: ys[0], y1: ys[1] }
}

export function depthSort(items: Placed[]) {
  const n = items.length
  const boxes = items.map(boxOf)
  const screens = boxes.map(screenBounds)
  const key = (i: number) =>
    boxes[i].x0 +
    boxes[i].x1 +
    boxes[i].z0 +
    boxes[i].z1 +
    (boxes[i].y0 + boxes[i].y1) * 0.6
  const indeg = new Array(n).fill(0)
  const out: number[][] = items.map(() => [])
  const edge = (a: number, b: number) => {
    out[a].push(b)
    indeg[b]++
  }
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const si = screens[i]
      const sj = screens[j]
      if (si.x1 <= sj.x0 || sj.x1 <= si.x0 || si.y1 <= sj.y0 || sj.y1 <= si.y0)
        continue
      const bi = boxes[i]
      const bj = boxes[j]
      const iFirst =
        bi.x1 <= bj.x0 + EPS || bi.z1 <= bj.z0 + EPS || bi.y1 <= bj.y0 + EPS
      const jFirst =
        bj.x1 <= bi.x0 + EPS || bj.z1 <= bi.z0 + EPS || bj.y1 <= bi.y0 + EPS
      if (iFirst && !jFirst) edge(i, j)
      else if (jFirst && !iFirst) edge(j, i)
      else if (key(i) <= key(j)) edge(i, j)
      else edge(j, i)
    }
  const done = new Array(n).fill(false)
  const result: Placed[] = []
  while (result.length < n) {
    let pick = -1
    for (let i = 0; i < n; i++)
      if (!done[i] && indeg[i] === 0 && (pick < 0 || key(i) < key(pick)))
        pick = i
    if (pick < 0)
      for (let i = 0; i < n; i++)
        if (
          !done[i] &&
          (pick < 0 ||
            indeg[i] < indeg[pick] ||
            (indeg[i] === indeg[pick] && key(i) < key(pick)))
        )
          pick = i
    done[pick] = true
    result.push(items[pick])
    for (const j of out[pick]) indeg[j]--
  }
  return result
}
