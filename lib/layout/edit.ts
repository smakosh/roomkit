import { isFixture } from "../fixtures"
import type { Category, Mount, Product, RoomType, Size, Turn } from "../types"
import { Composer, LIGHTS, type Dress } from "./composer"
import {
  bar,
  ceiling,
  corners,
  cushions,
  dine,
  ends,
  free,
  gadget,
  isBlind,
  isSmall,
  lounge,
  restOf,
  rugs,
  sleep,
  storage,
  tops,
  walls,
  work,
  type Picks,
} from "./groups"
import { isEntry, WALL, type RoomSpec, type Side } from "./room"
import {
  boxOf,
  categoryOf,
  centre,
  FACING,
  overlaps,
  productOf,
  turned,
  turnFor,
  type Box,
  type Composition,
  type Placed,
} from "./types"

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(lo, hi), Math.max(lo, v))
const SNAP = 14
const GRID = 5
const DOORWAY = 75
const SLIDE = 80
const TOUCH = 1.5
const DRAPE = 3

const TUCKS: Category[] = [
  "dining-chair",
  "desk-chair",
  "bar-stool",
  "high-chair",
  "stool",
]
const TABLES: Category[] = [
  "dining-table",
  "desk",
  "bar",
  "dressing-table",
  "side-table",
  "coffee-table",
]

const LOW = 10

// How high something rests on a piece: on the seat for a cushion, on the top for the rest.
function restOn(item: Placed, h: Placed): number | undefined {
  const host = productOf(h)
  if (!host || (h.mount !== "floor" && h.mount !== "wall")) return undefined
  const soft = categoryOf(item) === "cushion"
  const rest = soft
    ? (host.seat ?? (host.category === "bed" ? host.top : undefined))
    : host.top
  if (!rest || (h.mount === "floor" && rest.y < LOW)) return undefined
  return h.y + rest.y - (soft ? 1 : 0)
}

export function hostOf(item: Placed, all: Placed[]): Placed | undefined {
  if (item.mount !== "surface") return undefined
  const [cx, cz] = centre(item)
  let best: Placed | undefined
  let off = Infinity
  for (const h of all) {
    const rest = restOn(item, h)
    const level =
      (item.y > h.y + 2 && item.y <= h.y + h.h + 3) ||
      Math.abs(item.y - (rest ?? Infinity)) < 3
    const over =
      cx >= h.x - 1 &&
      cx <= h.x + h.w + 1 &&
      cz >= h.z - 1 &&
      cz <= h.z + h.d + 1
    if (h.key === item.key || !level || !over) continue
    if (h.mount !== "floor" && h.mount !== "wall") continue
    const gap = Math.abs(item.y - (rest ?? h.y + h.h + 40))
    if (gap >= off) continue
    off = gap
    best = h
  }
  return best
}

// Hung on a wall, like a picture or a bathroom cabinet without legs. It can't stand in the room.
const hangs = (p: Placed) =>
  p.mount === "wall" || (p.mount === "floor" && p.y > 1)

export const carriedBy = (host: Placed, all: Placed[]) =>
  host.mount === "floor" || host.mount === "wall"
    ? all.filter((q) => hostOf(q, all)?.key === host.key)
    : []

const bumps = (a: Placed, b: Placed) => {
  if (a.mount === "rug" || b.mount === "rug") return false
  const [p, q] = [categoryOf(a)!, categoryOf(b)!]
  if (
    (TUCKS.includes(p) && TABLES.includes(q)) ||
    (TUCKS.includes(q) && TABLES.includes(p))
  )
    return false
  const soft = p === "curtain" || q === "curtain"
  return overlaps(boxOf(a), boxOf(b), soft ? DRAPE : TOUCH)
}

function beforeCurtains(item: Placed, all: Placed[]) {
  let p = item
  for (const q of all) {
    if (categoryOf(q) !== "curtain" || !overlaps(boxOf(p), boxOf(q), DRAPE))
      continue
    if (q.turn === 0) p = { ...p, z: q.z + q.d }
    if (q.turn === 1) p = { ...p, x: q.x + q.w }
    if (q.turn === 2) p = { ...p, z: q.z - p.d }
    if (q.turn === 3) p = { ...p, x: q.x - p.w }
  }
  return p
}

function push(
  c: Composition,
  p: Placed,
  by: readonly [x: number, z: number],
  depth = 2
): Composition | null {
  const next = { ...p, x: p.x + by[0], z: p.z + by[1] }
  if (!within(next, c.spec) || (blocked(next, c) && !blocked(p, c))) return null
  const carried = carriedBy(p, c.placed)
  const group = [p, ...carried]
  const there = replace(c, next, carried, p)
  const hit = new Set(
    there.placed
      .filter((q) => group.some((g) => g.key === q.key))
      .flatMap((q) => clashes(q, there, group).map((k) => k.key))
  )
  let now: Composition | null = c
  for (const key of hit) {
    const q: Placed = now.placed.find((k) => k.key === key)!
    const slides = depth > 0 && q.mount === "floor" && !hangs(q)
    now = slides ? push(now, q, by, depth - 1) : null
    if (!now) return null
  }
  return replace(now, next, carried, p)
}

export function clearCurtains(c: Composition): Composition {
  let now = c
  for (const { key } of c.placed) {
    const p = now.placed.find((q) => q.key === key)!
    if (p.mount !== "floor" || hangs(p)) continue
    const next = beforeCurtains(p, now.placed)
    if (next !== p) now = push(now, p, [next.x - p.x, next.z - p.z]) ?? now
  }
  return now
}

export function clashes(item: Placed, c: Composition, ignore: Placed[] = []) {
  const skip = new Set([item.key, ...ignore.map((p) => p.key)])
  return c.placed.filter((q) => !skip.has(q.key) && bumps(item, q))
}

const gapTo = (side: Side, b: Box, { w, d }: RoomSpec) =>
  side === "back"
    ? b.z0
    : side === "front"
      ? d - b.z1
      : side === "left"
        ? b.x0
        : w - b.x1

const flat = (side: Side) => side === "back" || side === "front"
const spanOn = (side: Side, b: Box) =>
  flat(side) ? ([b.x0, b.x1] as const) : ([b.z0, b.z1] as const)

// Nothing stands in front of a door, and nothing hangs over a door or a window.
export function blocked(item: Placed, { spec }: Composition) {
  const hung = item.mount === "wall"
  if ((!hung && item.mount !== "floor") || categoryOf(item) === "curtain")
    return false
  const b = boxOf(item)
  return spec.openings.some((o) => {
    const entry = isEntry(o)
    if (!hung && !entry) return false
    if (gapTo(o.side, b, spec) >= (entry ? DOORWAY : 6)) return false
    const [from, to] = spanOn(o.side, b)
    if (from >= o.at + o.w / 2 - 4 || to <= o.at - o.w / 2 + 4) return false
    if (!hung) return true
    return entry ? b.y0 < 200 : b.y0 < o.sill + o.h - 1 && b.y1 > o.sill + 1
  })
}

const within = (p: Placed, { w, d, outdoor }: RoomSpec) =>
  p.x >= -0.5 &&
  p.z >= -0.5 &&
  p.x + p.w <= w + 0.5 &&
  p.z + p.d <= d + 0.5 &&
  (Boolean(outdoor) || p.y + p.h <= WALL + 0.5)

const replace = (
  c: Composition,
  next: Placed,
  carried: Placed[] = [],
  from?: Placed
): Composition => ({
  ...c,
  placed: c.placed.map((p) => {
    if (p.key === next.key) return next
    if (!from || !carried.some((q) => q.key === p.key)) return p
    const spin = (next.turn - from.turn + 4) % 4
    let [dx, dz] = [
      p.x + p.w / 2 - (from.x + from.w / 2),
      p.z + p.d / 2 - (from.z + from.d / 2),
    ]
    for (let i = 0; i < spin; i++) [dx, dz] = [dz, -dx]
    const [w, d] = spin % 2 ? [p.d, p.w] : [p.w, p.d]
    const [cx, cz] = [next.x + next.w / 2 + dx, next.z + next.d / 2 + dz]
    return {
      ...p,
      w,
      d,
      turn: ((p.turn + spin) % 4) as Turn,
      x: clamp(cx - w / 2, next.x, next.x + next.w - w),
      z: clamp(cz - d / 2, next.z, next.z + next.d - d),
      y: p.y + next.y - from.y,
    }
  }),
})

const face = (p: Placed, turn: Turn): Placed => {
  if (turn === p.turn) return p
  const swap = turn % 2 !== p.turn % 2
  const [w, d] = swap ? [p.d, p.w] : [p.w, p.d]
  return { ...p, turn, w, d, x: p.x + (p.w - w) / 2, z: p.z + (p.d - d) / 2 }
}

// The room with `next` in place of `from`, or null when it, or what it carries, has no space there.
function seat(
  c: Composition,
  from: Placed,
  next: Placed,
  carried = carriedBy(from, c.placed)
): Composition | null {
  const group = [from, ...carried]
  if (
    !within(next, c.spec) ||
    blocked(next, c) ||
    clashes(next, c, group).length
  )
    return null
  const now = replace(c, next, carried, from)
  const bad = carried.some((old) => {
    const p = now.placed.find((q) => q.key === old.key)!
    const out = !within(p, c.spec) && within(old, c.spec)
    return out || clashes(p, now, group).length > 0
  })
  return bad ? null : now
}

function nearest(
  c: Composition,
  from: Placed,
  next: Placed,
  carried: Placed[]
): Composition | null {
  const tries = [{ gap: 0, p: next }]
  for (let r = GRID; r <= 60; r += GRID)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const p = {
        ...next,
        x: clamp(next.x + Math.cos(a) * r, 0, c.spec.w - next.w),
        z: clamp(next.z + Math.sin(a) * r, 0, c.spec.d - next.d),
      }
      tries.push({ gap: Math.hypot(p.x - next.x, p.z - next.z), p })
    }
  for (const { p } of tries.sort((a, b) => a.gap - b.gap)) {
    const now = seat(c, from, p, carried)
    if (now) return now
  }
  return null
}

export interface Moved {
  composition: Composition
  item: Placed
  ok: boolean
}

interface MoveOptions {
  settle?: boolean
  wall?: Side | null
  turn?: Turn
  slide?: number
  alone?: boolean
}

const load = (from: Placed, c: Composition, o: MoveOptions) =>
  o.alone ? [] : carriedBy(from, c.placed)

const moved = (composition: Composition, key: string, ok = true): Moved => ({
  composition,
  item: composition.placed.find((p) => p.key === key)!,
  ok,
})

const nearWalls = (cx: number, cz: number, { w, d }: RoomSpec) =>
  (
    [
      ["back", cz],
      ["left", cx],
      ["right", w - cx],
      ["front", d - cz],
    ] as [Side, number][]
  ).sort((a, b) => a[1] - b[1])

function moveOnWall(
  c: Composition,
  from: Placed,
  cx: number,
  cz: number,
  o: MoveOptions
): Moved {
  const { w: W, d: D } = c.spec
  const side = o.wall ?? nearWalls(cx, cz, c.spec)[0][0]
  const p = face(from, turnFor[side])
  const long = flat(side) ? p.w : p.d
  const len = flat(side) ? W : D
  const carried = load(from, c, o)
  // Above whatever stands against the wall there, as long as the ceiling is high enough.
  const lift = (q: Placed) => {
    if (from.mount === "floor" || categoryOf(from) === "curtain") return from.y
    const [a, b] = spanOn(side, boxOf(q))
    const tops = c.placed.flatMap((h) => {
      if (h.mount !== "floor" && h.mount !== "surface") return []
      const box = boxOf(h)
      const [u, v] = spanOn(side, box)
      return gapTo(side, box, c.spec) < 55 && u < b - 2 && v > a + 2
        ? [h.y + h.h + 10]
        : []
    })
    const y = Math.max(from.y, ...tops)
    return y + q.h <= WALL - 4 ? y : from.y
  }
  const at = (t: number): Placed => {
    const s = clamp(t, 1, len - long - 1)
    const q = {
      ...p,
      x: flat(side) ? s : side === "left" ? 0 : W - p.w,
      z: flat(side) ? (side === "back" ? 0 : D - p.d) : s,
    }
    return { ...q, y: lift(q) }
  }
  const want = (flat(side) ? cx : cz) - long / 2
  if (!o.settle) {
    const next = at(want)
    const now = seat(c, from, next, carried)
    return moved(now ?? replace(c, next, carried, from), from.key, Boolean(now))
  }
  for (let r = 0; r <= (o.slide ?? SLIDE); r += GRID)
    for (const s of r ? [r, -r] : [0]) {
      const now = seat(c, from, at(want + s), carried)
      if (now) return moved(now, from.key)
    }
  return moved(c, from.key, false)
}

function moveOnTop(
  c: Composition,
  from: Placed,
  cx: number,
  cz: number,
  o: MoveOptions
): Moved | null {
  const own = o.alone ? undefined : hostOf(from, c.placed)
  const host =
    c.placed.find((h) => {
      const y = restOn(from, h)
      const hosts = productOf(from)?.hosts
      if (isFixture(from.productId) && !hosts?.includes(categoryOf(h)!))
        return false
      return (
        y !== undefined &&
        from.w <= h.w + 4 &&
        from.d <= h.d + 4 &&
        y < 185 &&
        y + from.h <= WALL - 4 &&
        cx >= h.x &&
        cx <= h.x + h.w &&
        cz >= h.z &&
        cz <= h.z + h.d
      )
    }) ?? own
  if (!host) return null
  const p = face(from, o.turn ?? (host === own ? from.turn : host.turn))
  const y = restOn(from, host) ?? from.y
  const on = (
    v: number,
    size: number,
    from: number,
    long: number,
    len: number
  ) =>
    size > long
      ? clamp(from + (long - size) / 2, 0, len - size)
      : clamp(v, from, from + long - size)
  const at = (x: number, z: number): Placed => ({
    ...p,
    y,
    x: on(x, p.w, host.x, host.w, c.spec.w),
    z: on(z, p.d, host.z, host.d, c.spec.d),
  })
  const fits = (q: Placed) =>
    within(q, c.spec) && !clashes(q, c, [from, host]).length
  const next = at(cx - p.w / 2, cz - p.d / 2)
  if (fits(next) || !o.settle)
    return moved(replace(c, next), from.key, fits(next))
  let best: Placed | null = null
  let far = Infinity
  for (let x = host.x; x <= host.x + host.w - p.w; x += GRID)
    for (let z = host.z; z <= host.z + host.d - p.d; z += GRID) {
      const q = at(x, z)
      const gap = Math.hypot(q.x - next.x, q.z - next.z)
      if (gap >= far || !fits(q)) continue
      far = gap
      best = q
    }
  return best ? moved(replace(c, best), from.key) : moved(c, from.key, false)
}

export function movePiece(
  c: Composition,
  key: string,
  cx: number,
  cz: number,
  o: MoveOptions = {}
): Moved | null {
  const from = c.placed.find((p) => p.key === key)
  if (!from) return null
  if (hangs(from)) return moveOnWall(c, from, cx, cz, o)
  if (from.mount === "surface") return moveOnTop(c, from, cx, cz, o)
  const { w: W, d: D } = c.spec
  const product = productOf(from)
  const floor = from.mount === "floor"
  let p = o.turn === undefined ? from : face(from, o.turn)
  const stands =
    product?.placement === "wall" || product?.placement === "corner"
  if (floor && stands && o.turn === undefined) {
    const [side, gap] = o.wall
      ? ([o.wall, 0] as const)
      : nearWalls(cx, cz, c.spec)[0]
    if (gap < product!.dims.d / 2 + 22) p = face(p, turnFor[side])
  }
  let x = cx - p.w / 2
  let z = cz - p.d / 2
  if (o.wall === "left") x = 0
  if (o.wall === "right") x = W - p.w
  if (o.wall === "back") z = 0
  if (o.wall === "front") z = D - p.d
  if (floor) {
    const snap = (v: number, size: number, len: number) =>
      v < SNAP
        ? 1
        : v + size > len - SNAP
          ? len - size - 1
          : Math.round(v / GRID) * GRID
    x = snap(x, p.w, W)
    z = snap(z, p.d, D)
  }
  const at = { ...p, x: clamp(x, 0, W - p.w), z: clamp(z, 0, D - p.d) }
  const next = floor ? beforeCurtains(at, c.placed) : at
  if (from.mount === "rug") return moved(replace(c, next), key)
  const carried = load(from, c, o)
  const now = seat(c, from, next, carried)
  if (!o.settle)
    return moved(now ?? replace(c, next, carried, from), key, Boolean(now))
  const spot = now ?? nearest(c, from, next, carried)
  return spot ? moved(spot, key) : moved(c, key, false)
}

export function rotatePiece(c: Composition, key: string): Moved | null {
  const from = c.placed.find((p) => p.key === key)
  if (!from) return null
  const { w: W, d: D } = c.spec
  if (hangs(from)) {
    const order: Side[] = ["back", "right", "front", "left"]
    const now = order.findIndex((s) => turnFor[s] === from.turn)
    for (const k of [1, 2, 3]) {
      const next = moveOnWall(c, from, W / 2, D / 2, {
        wall: order[(now + k) % 4],
        settle: true,
        slide: Math.max(W, D),
      })
      if (next.ok) return next
    }
    return moved(c, key, false)
  }
  for (const k of [1, 2, 3]) {
    const turn = ((from.turn + k) % 4) as Turn
    if (from.mount === "surface") {
      const [cx, cz] = centre(from)
      const next = moveOnTop(c, from, cx, cz, { settle: true, turn })
      if (next?.ok) return next
      continue
    }
    const p = face(from, turn)
    const next = {
      ...p,
      x: clamp(p.x, 0, W - p.w),
      z: clamp(p.z, 0, D - p.d),
    }
    const spot =
      from.mount === "rug"
        ? replace(c, next)
        : nearest(c, from, next, carriedBy(from, c.placed))
    if (spot) return moved(spot, key)
  }
  return moved(c, key, false)
}

export function takeOut(c: Composition, keys: string[]) {
  const carried = c.placed
    .filter((p) => keys.includes(p.key))
    .flatMap((p) => carriedBy(p, c.placed))
    .filter((p) => !keys.includes(p.key))
  const gone = new Set([...keys, ...carried.map((p) => p.key)])
  const rest = { ...c, placed: c.placed.filter((p) => !gone.has(p.key)) }
  return { rest, carried }
}

// Finds a place for pieces that lost theirs: the same spot when something new stands there, any other after that.
export const rehouse = (c: Composition, room: RoomType, pieces: Placed[]) => {
  const yours = (p: Placed) => Number(isFixture(p.productId))
  const queue = [...pieces].sort((a, b) => yours(b) - yours(a))
  return queue.reduce((now, p) => {
    const product = productOf(p)
    if (!product || now.placed.some((q) => q.key === p.key)) return now
    const [cx, cz] = centre(p)
    const back = { ...now, placed: [...now.placed, p] }
    const same = moveOnTop(back, p, cx, cz, { settle: true, alone: true })
    if (same?.ok) return same.composition
    const next = isFixture(p.productId)
      ? plugIn(now, room, product, p)
      : placeProduct(now, room, product, { most: 1 })
    const spot = next?.placed.at(-1)
    if (!spot) return now
    return { ...now, placed: [...now.placed, { ...spot, key: p.key }] }
  }, c)
}

// Your own TV or screen on the closest bench or desk that has none yet, in the size that suits it.
function plugIn(
  c: Composition,
  room: RoomType,
  kind: Product,
  before?: Placed
): Composition | null {
  const [x, z] = before ? centre(before) : [0, 0]
  const away = (h: Placed) => Math.hypot(centre(h)[0] - x, centre(h)[1] - z)
  const hosts = c.placed.filter(
    (h) =>
      kind.hosts?.includes(categoryOf(h)!) &&
      !carriedBy(h, c.placed).some((q) => q.productId === kind.id)
  )
  for (const h of hosts.sort((a, b) => away(a) - away(b))) {
    const spot = gadget(composerOf(c, room), h)
    if (spot) return { ...c, placed: [...c.placed, spot] }
  }
  return null
}

const dressing = (p: Placed): Dress[] => {
  const product = productOf(p)
  if (product?.category !== "curtain") return []
  return [isBlind(product) ? "blind" : "curtain"]
}

const STEPS = [
  sleep,
  lounge,
  work,
  dine,
  bar,
  storage,
  ends,
  corners,
  rugs,
  walls,
  tops,
  cushions,
  ceiling,
]

const tight = (c: Composition, keys: Set<string>) =>
  c.placed.filter(
    (p) =>
      keys.has(p.key) && clashes(p, c).some((q) => categoryOf(q) !== "curtain")
  )

// Curtains push furniture forward. A window where nothing can move stays bare.
function hangCurtains(c: Composition, panes: Placed[]): Composition | null {
  let left = panes
  while (left.length) {
    const now = clearCurtains({ ...c, placed: [...c.placed, ...left] })
    const bad = new Set(
      tight(now, new Set(left.map((p) => p.key))).map((p) => p.key)
    )
    if (!bad.size) return now
    left = left.filter((p) => !bad.has(p.key))
  }
  return null
}

function composerOf(c: Composition, room: RoomType) {
  const composer = new Composer(room, c.spec)
  composer.placed = [...c.placed]
  composer.seed(c.placed)
  for (const kind of new Set(c.placed.flatMap(dressing))) composer.dress(kind)
  return composer
}

export function placeProduct(
  c: Composition,
  room: RoomType,
  product: Product,
  o: { near?: Placed | undefined; most?: number } = {}
): Composition | null {
  const composer = composerOf(c, room)
  const before = new Set(c.placed.map((p) => p.key))
  const picks: Picks = new Map([[product.category, [product]]])
  for (const step of STEPS) if (picks.size) step(composer, picks)
  const { mount, y } = restOf(product)
  if (picks.size && mount === "wall") free(composer, product, 150)
  const stands = mount === "floor" && !y
  if (picks.size && stands && !composer.onWall(product, { front: 40 }))
    composer.corner(product)
  const fresh = composer.placed.filter((p) => !before.has(p.key))
  const near = o.near && centre(o.near)
  const gap = (p: Placed) =>
    near ? Math.hypot(centre(p)[0] - near[0], centre(p)[1] - near[1]) : 0
  const added = fresh
    .filter((p) => p.productId === product.id)
    .sort((a, b) => gap(a) - gap(b))
    .slice(0, o.most ?? Infinity)
  if (!added.length) return null
  if (product.category === "curtain") return hangCurtains(c, added)
  const extra = fresh.filter(
    (p) => isFixture(p.productId) && p.productId !== product.id
  )
  const next = { ...c, placed: [...c.placed, ...extra, ...added] }
  if (!near || added.length > 1) return next
  const there = movePiece(next, added[0].key, ...near, { settle: true })
  return there?.ok ? there.composition : next
}

// The free floor closest to a point, anywhere in the room.
function clearing(
  c: Composition,
  product: Product,
  [cx, cz]: readonly [x: number, z: number],
  turn: Turn
): Composition | null {
  const { mount, y } = restOf(product)
  if (mount !== "floor" || y) return null
  const copy = copyOf(c, product)
  const spots = [turn, ((turn + 1) % 4) as Turn].flatMap((way, i) => {
    const size = turned(product.dims, way)
    const out: { p: Placed; gap: number }[] = []
    for (let x = 0; x <= c.spec.w - size.w; x += GRID * 2)
      for (let z = 0; z <= c.spec.d - size.d; z += GRID * 2) {
        const p = { ...copy, turn: way, ...size, x, z }
        const [px, pz] = centre(p)
        out.push({ p, gap: Math.hypot(px - cx, pz - cz) + i * GRID })
      }
    return out
  })
  for (const { p } of spots.sort((a, b) => a.gap - b.gap))
    if (!blocked(p, c) && !clashes(p, c).length)
      return { ...c, placed: [...c.placed, p] }
  return null
}

// One more of a product, wherever there is a place for it.
export function another(
  c: Composition,
  room: RoomType,
  product: Product,
  near?: Placed
) {
  if (isFixture(product.id)) return plugIn(c, room, product)
  const at = near ? centre(near) : ([c.spec.w / 2, c.spec.d / 2] as const)
  return (
    placeProduct(c, room, product, { near, most: 1 }) ??
    clearing(c, product, at, near?.turn ?? 0)
  )
}

const deep = (s: Size, turn: Turn) => (turn % 2 ? s.w : s.d)

const SIDE_OF: Record<Turn, Side> = {
  0: "back",
  1: "left",
  2: "front",
  3: "right",
}

function copyOf(c: Composition, product: Product): Placed {
  const light = LIGHTS[product.category]
  return {
    key: `${product.id}#${nextCopy(c, product.id)}`,
    productId: product.id,
    ...restOf(product),
    turn: 0,
    x: 0,
    z: 0,
    ...product.dims,
    ...(light ? { light } : {}),
  }
}

// Puts another product exactly where a piece stands: same back edge, same direction, same height on the wall.
export function standIn(
  c: Composition,
  old: Placed,
  product: Product
): Composition | null {
  const { mount: natural, y } = restOf(product)
  const shelved = old.mount === "surface" && natural === "floor"
  const mount = shelved && isSmall(product) ? "surface" : natural
  const tied = (m: Mount) => m !== "floor" && m !== "wall"
  const elsewhere = mount !== old.mount && [mount, old.mount].some(tied)
  if (elsewhere || mount === "ceiling" || product.category === "curtain")
    return null
  const size = turned(product.dims, old.turn)
  const [fx, fz] = FACING[old.turn]
  const slip = tied(mount)
    ? 0
    : (deep(size, old.turn) - deep(old, old.turn)) / 2
  const [cx, cz] = centre(old)
  // A mirror that leans on the wall starts at the floor. Pictures keep their middle.
  const leans = [y, restOf(productOf(old)!).y].some((v) => v < 10)
  const level =
    old.mount === "wall" && !leans
      ? clamp(old.y + (old.h - size.h) / 2, 3, WALL - size.h - 4)
      : y
  const next: Placed = {
    ...copyOf(c, product),
    mount,
    turn: old.turn,
    ...size,
    x: clamp(cx + fx * slip - size.w / 2, 0, c.spec.w - size.w),
    y: mount === "surface" ? old.y : mount === "wall" ? level : y,
    z: clamp(cz + fz * slip - size.d / 2, 0, c.spec.d - size.d),
  }
  const room = { ...c, placed: [...c.placed, next] }
  if (mount === "rug") return within(next, c.spec) ? room : null
  const at = centre(next)
  if (mount === "surface") {
    const host = hostOf(next, room.placed)
    const fits =
      host &&
      next.y + next.h <= WALL - 4 &&
      size.w <= host.w + 2 &&
      size.d <= host.d + 2 &&
      !clashes(next, room, [host]).length
    if (fits) return room
    const there = moveOnTop(room, next, ...at, { settle: true, alone: true })
    return there?.ok ? there.composition : null
  }
  if (hangs(next)) {
    const wall = SIDE_OF[old.turn]
    const o = { settle: true, alone: true, wall }
    const there = moveOnWall(room, next, ...at, o)
    return there.ok ? there.composition : null
  }
  return nearest(room, next, beforeCurtains(next, c.placed), [])
}

export function duplicate(c: Composition, key: string): Composition | null {
  const item = c.placed.find((p) => p.key === key)
  if (!item || categoryOf(item) === "curtain") return null
  const copy: Placed = {
    ...item,
    key: `${item.productId}#${nextCopy(c, item.productId)}`,
  }
  const next = { ...c, placed: [...c.placed, copy] }
  for (const [dx, dz] of [
    [item.w + 6, 0],
    [-item.w - 6, 0],
    [0, item.d + 6],
    [0, -item.d - 6],
    [item.w + 30, item.d + 30],
  ]) {
    const there = movePiece(
      next,
      copy.key,
      item.x + item.w / 2 + dx,
      item.z + item.d / 2 + dz,
      { settle: true, turn: item.turn, alone: true }
    )
    if (
      there?.ok &&
      Math.hypot(there.item.x - item.x, there.item.z - item.z) > 4
    )
      return there.composition
  }
  return null
}

const nextCopy = (c: Composition, productId: string) =>
  Math.max(
    0,
    ...c.placed
      .filter((p) => p.productId === productId)
      .map((p) => Number(p.key.split("#").pop()) || 1)
  ) + 1

export const sideName = (p: Placed, c: Composition): Side | null => {
  if (p.turn === 0 && p.z < 20) return "back"
  if (p.turn === 1 && p.x < 20) return "left"
  if (p.turn === 2 && p.z + p.d > c.spec.d - 20) return "front"
  if (p.turn === 3 && p.x + p.w > c.spec.w - 20) return "right"
  return null
}
