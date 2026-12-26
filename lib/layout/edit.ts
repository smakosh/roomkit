import type { Category, Product, RoomType, Turn } from "../types"
import { Composer, type Dress } from "./composer"
import {
  bar,
  ceiling,
  corners,
  cushions,
  dine,
  ends,
  isBlind,
  lounge,
  rugs,
  sleep,
  storage,
  tops,
  walls,
  work,
  type Picks,
} from "./groups"
import { isEntry, type Side } from "./room"
import {
  boxOf,
  categoryOf,
  overlaps,
  productOf,
  turned,
  turnFor,
  type Composition,
  type Placed,
} from "./types"

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(lo, hi), Math.max(lo, v))
const SNAP = 14
const GRID = 5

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

export function carriedBy(host: Placed, all: Placed[]) {
  if (
    host.mount === "surface" ||
    host.mount === "rug" ||
    host.mount === "ceiling"
  )
    return []
  return all.filter((q) => {
    if (q === host || q.mount !== "surface") return false
    const [cx, cz] = [q.x + q.w / 2, q.z + q.d / 2]
    return (
      q.y > host.y + 5 &&
      q.y <= host.y + host.h + 3 &&
      cx >= host.x - 1 &&
      cx <= host.x + host.w + 1 &&
      cz >= host.z - 1 &&
      cz <= host.z + host.d + 1
    )
  })
}

export const hostOf = (item: Placed, all: Placed[]) =>
  item.mount === "surface"
    ? all.find((h) => h !== item && carriedBy(h, all).includes(item))
    : undefined

const bumps = (a: Placed, b: Placed) => {
  if (b.mount === "rug" || b.mount === "ceiling" || a === b) return false
  const [p, q] = [categoryOf(a)!, categoryOf(b)!]
  if (
    (TUCKS.includes(p) && TABLES.includes(q)) ||
    (TUCKS.includes(q) && TABLES.includes(p))
  )
    return false
  return overlaps(boxOf(a), boxOf(b), 1.5)
}

function beforeCurtains(item: Placed, all: Placed[]) {
  let p = item
  for (const q of all) {
    if (categoryOf(q) !== "curtain" || !overlaps(boxOf(p), boxOf(q), 1.5))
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
  if (
    next.x < 0 ||
    next.z < 0 ||
    next.x + next.w > c.spec.w ||
    next.z + next.d > c.spec.d ||
    (blocksDoor(next, c) && !blocksDoor(p, c))
  )
    return null
  const carried = carriedBy(p, c.placed)
  let now: Composition | null = c
  for (const q of clashes(next, c, [p, ...carried])) {
    now = depth && q.mount === "floor" ? push(now, q, by, depth - 1) : null
    if (!now) return null
  }
  return replace(now, next, carried, p)
}

export function clearCurtains(c: Composition): Composition {
  let now = c
  for (const { key } of c.placed) {
    const p = now.placed.find((q) => q.key === key)!
    if (p.mount !== "floor") continue
    const next = beforeCurtains(p, now.placed)
    if (next !== p) now = push(now, p, [next.x - p.x, next.z - p.z]) ?? now
  }
  return now
}

export function clashes(item: Placed, c: Composition, ignore: Placed[] = []) {
  if (item.mount === "rug" || item.mount === "ceiling") return []
  return c.placed.filter(
    (q) => q.key !== item.key && !ignore.includes(q) && bumps(item, q)
  )
}

export function blocksDoor(item: Placed, c: Composition) {
  if (item.mount === "rug" || item.mount === "ceiling") return false
  const b = boxOf(item)
  return c.spec.openings.filter(isEntry).some((o) => {
    const near =
      o.side === "back"
        ? b.z0 < 60
        : o.side === "front"
          ? b.z1 > c.spec.d - 60
          : o.side === "left"
            ? b.x0 < 60
            : b.x1 > c.spec.w - 60
    const [a, z] =
      o.side === "back" || o.side === "front" ? [b.x0, b.x1] : [b.z0, b.z1]
    return near && a < o.at + o.w / 2 - 4 && z > o.at - o.w / 2 + 4
  })
}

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

function free(item: Placed, c: Composition, ignore: Placed[]): Placed | null {
  const fits = (p: Placed) =>
    p.x >= -0.5 &&
    p.z >= -0.5 &&
    p.x + p.w <= c.spec.w + 0.5 &&
    p.z + p.d <= c.spec.d + 0.5 &&
    !clashes(p, c, ignore).length &&
    !blocksDoor(p, c)
  if (fits(item)) return item
  let best: Placed | null = null
  let far = Infinity
  for (let r = GRID; r <= 60; r += GRID)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2
      const p = {
        ...item,
        x: clamp(item.x + Math.cos(a) * r, 0, c.spec.w - item.w),
        z: clamp(item.z + Math.sin(a) * r, 0, c.spec.d - item.d),
      }
      const gap = Math.hypot(p.x - item.x, p.z - item.z)
      if (gap < far && fits(p)) {
        far = gap
        best = p
      }
    }
  return best
}

export interface Moved {
  composition: Composition
  item: Placed
  ok: boolean
}

export function movePiece(
  c: Composition,
  key: string,
  cx: number,
  cz: number,
  o: { settle?: boolean; wall?: Side | null; turn?: Turn } = {}
): Moved | null {
  const from = c.placed.find((p) => p.key === key)
  if (!from) return null
  const { w: W, d: D } = c.spec
  const product = productOf(from)
  if (from.mount === "wall") {
    const near: [Side, number][] = [
      ["back", cz],
      ["left", cx],
      ["front", D - cz],
      ["right", W - cx],
    ]
    const side = o.wall ?? near.sort((a, b) => a[1] - b[1])[0][0]
    const p = face(from, turnFor[side])
    const next: Placed = {
      ...p,
      x:
        side === "left"
          ? 0
          : side === "right"
            ? W - p.w
            : clamp(cx - p.w / 2, 1, W - p.w - 1),
      z:
        side === "back"
          ? 0
          : side === "front"
            ? D - p.d
            : clamp(cz - p.d / 2, 1, D - p.d - 1),
    }
    const ok = !clashes(next, c, [from]).length
    if (!ok && o.settle) return { composition: c, item: from, ok: false }
    return { composition: replace(c, next), item: next, ok }
  }
  if (from.mount === "surface") {
    const under = c.placed.filter((h) => {
      const top = productOf(h)?.top
      return (
        h !== from &&
        h.mount !== "surface" &&
        h.mount !== "rug" &&
        h.mount !== "ceiling" &&
        top &&
        cx >= h.x &&
        cx <= h.x + h.w &&
        cz >= h.z &&
        cz <= h.z + h.d &&
        top.y + h.y < 185
      )
    })
    const host = under[0] ?? hostOf(from, c.placed)
    if (!host) return null
    const y = host.y + (productOf(host)?.top?.y ?? host.h)
    const p = face(from, host.turn)
    const next: Placed = {
      ...p,
      y,
      x: clamp(cx - p.w / 2, host.x, host.x + host.w - p.w),
      z: clamp(cz - p.d / 2, host.z, host.z + host.d - p.d),
    }
    const ok = !clashes(next, c, [from, host]).length
    if (!ok && o.settle) return { composition: c, item: from, ok: false }
    return { composition: replace(c, next), item: next, ok }
  }
  let p = o.turn === undefined ? from : face(from, o.turn)
  const stands =
    product?.placement === "wall" || product?.placement === "corner"
  const size = product
    ? turned({ w: product.dims.w, d: product.dims.d, h: from.h }, 0)
    : null
  if (from.mount === "floor" && stands && size && o.turn === undefined) {
    const near: [Side, number][] = [
      ["back", cz],
      ["left", cx],
      ["right", W - cx],
      ["front", D - cz],
    ]
    const [side, gap] = o.wall
      ? ([o.wall, 0] as [Side, number])
      : near.sort((a, b) => a[1] - b[1])[0]
    if (gap < product!.dims.d / 2 + 22) p = face(p, turnFor[side])
  }
  let x = cx - p.w / 2
  let z = cz - p.d / 2
  if (o.wall === "left") x = 0
  if (o.wall === "right") x = W - p.w
  if (o.wall === "back") z = 0
  if (o.wall === "front") z = D - p.d
  if (from.mount === "floor") {
    if (x < SNAP) x = 1
    else if (x + p.w > W - SNAP) x = W - p.w - 1
    else x = Math.round(x / GRID) * GRID
    if (z < SNAP) z = 1
    else if (z + p.d > D - SNAP) z = D - p.d - 1
    else z = Math.round(z / GRID) * GRID
  }
  const at: Placed = {
    ...p,
    x: clamp(x, 0, W - p.w),
    z: clamp(z, 0, D - p.d),
  }
  const next = from.mount === "floor" ? beforeCurtains(at, c.placed) : at
  const carried = carriedBy(from, c.placed)
  if (from.mount !== "floor")
    return {
      composition: replace(c, next, carried, from),
      item: next,
      ok: true,
    }
  const spot = free(next, c, [from, ...carried])
  if (o.settle) {
    if (!spot) return { composition: c, item: from, ok: false }
    return {
      composition: replace(c, spot, carried, from),
      item: spot,
      ok: true,
    }
  }
  const ok = spot === next
  return { composition: replace(c, next, carried, from), item: next, ok }
}

export function rotatePiece(c: Composition, key: string): Moved | null {
  const from = c.placed.find((p) => p.key === key)
  if (!from) return null
  if (from.mount === "wall") {
    const order: Side[] = ["back", "right", "front", "left"]
    const side =
      order[(order.findIndex((s) => turnFor[s] === from.turn) + 1) % 4]
    return movePiece(c, key, c.spec.w / 2, c.spec.d / 2, {
      wall: side,
      settle: true,
    })
  }
  const carried = carriedBy(from, c.placed)
  for (let k = 1; k < 4; k++) {
    const p = face(from, ((from.turn + k) % 4) as Turn)
    const next = {
      ...p,
      x: clamp(p.x, 0, c.spec.w - p.w),
      z: clamp(p.z, 0, c.spec.d - p.d),
    }
    const spot =
      from.mount === "floor" ? free(next, c, [from, ...carried]) : next
    if (spot)
      return {
        composition: replace(c, spot, carried, from),
        item: spot,
        ok: true,
      }
  }
  return { composition: c, item: from, ok: false }
}

export function dropPiece(c: Composition, key: string): Composition {
  const item = c.placed.find((p) => p.key === key)
  if (!item) return c
  const gone = new Set([key, ...carriedBy(item, c.placed).map((p) => p.key)])
  return { ...c, placed: c.placed.filter((p) => !gone.has(p.key)) }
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

export function placeProduct(
  c: Composition,
  room: RoomType,
  product: Product,
  near?: { x: number; z: number }
): Placed[] | null {
  const composer = new Composer(room, c.spec)
  composer.placed = [...c.placed]
  composer.seed(c.placed)
  for (const kind of new Set(c.placed.flatMap(dressing))) composer.dress(kind)
  const before = new Set(c.placed.map((p) => p.key))
  const picks: Picks = new Map([[product.category, [product]]])
  for (const step of STEPS) if (picks.size) step(composer, picks)
  for (const list of picks.values())
    for (const p of list)
      if (!composer.onWall(p, { front: 40 })) composer.corner(p)
  const added = composer.placed.filter((p) => !before.has(p.key))
  if (!added.length) return null
  if (near && added.length === 1) {
    const next = { ...c, placed: [...c.placed, ...added] }
    const moved = movePiece(next, added[0].key, near.x, near.z, {
      settle: true,
    })
    if (moved?.ok) return [moved.item]
  }
  return added
}

export function duplicate(c: Composition, key: string): Composition | null {
  const item = c.placed.find((p) => p.key === key)
  if (!item) return null
  const used = c.placed
    .filter((p) => p.productId === item.productId)
    .map((p) => Number(p.key.split("#").pop()) || 1)
  const copy: Placed = {
    ...item,
    key: `${item.productId}#${Math.max(...used) + 1}`,
  }
  const next = { ...c, placed: [...c.placed, copy] }
  for (const [dx, dz] of [
    [item.w + 6, 0],
    [-item.w - 6, 0],
    [0, item.d + 6],
    [0, -item.d - 6],
    [item.w + 30, item.d + 30],
  ]) {
    const moved = movePiece(
      next,
      copy.key,
      item.x + item.w / 2 + dx,
      item.z + item.d / 2 + dz,
      { settle: true, turn: item.turn }
    )
    if (
      moved?.ok &&
      Math.hypot(moved.item.x - item.x, moved.item.z - item.z) > 4
    )
      return moved.composition
  }
  return null
}

export const sideName = (p: Placed, c: Composition): Side | null => {
  if (p.turn === 0 && p.z < 20) return "back"
  if (p.turn === 1 && p.x < 20) return "left"
  if (p.turn === 2 && p.z + p.d > c.spec.d - 20) return "front"
  if (p.turn === 3 && p.x + p.w > c.spec.w - 20) return "right"
  return null
}
