import { PRODUCTS } from "../catalog"
import type {
  Category,
  PickedItem,
  PlacedOverride,
  Product,
  RoomSize,
  RoomType,
} from "../types"
import { Composer } from "./composer"
import { clearCurtains } from "./edit"
import {
  bar,
  ceiling,
  corners,
  cushions,
  dine,
  ends,
  isBlind,
  kitchen,
  lounge,
  rugs,
  sleep,
  storage,
  tops,
  walls,
  wash,
  work,
  type Picks,
} from "./groups"
import { roomSpec } from "./room"
import { boxOf, overlaps, turned, type Composition, type Placed } from "./types"

export * from "./edit"
export * from "./room"
export * from "./types"

type Group = (c: Composer, picks: Picks) => void

const LAST: Group[] = [ends, corners, rugs, walls, tops, cushions, ceiling]
const PLANS: Partial<Record<RoomType, Group[]>> = {
  living: [lounge, storage, work, dine, bar],
  bedroom: [sleep, storage, work, lounge],
  kitchen: [kitchen, dine, bar, storage],
  bathroom: [wash, storage],
  dining: [dine, storage, bar, lounge],
  office: [work, storage, lounge],
  kids: [sleep, storage, work, dine, lounge],
  nursery: [sleep, storage, lounge],
  studio: [sleep, lounge, kitchen, storage, dine, work],
  balcony: [dine, lounge, storage],
  garden: [dine, lounge, bar, storage],
}
const ANY: Group[] = [sleep, storage, lounge, kitchen, work, dine, bar]

export function compose(
  room: RoomType,
  picks: Pick<PickedItem, "productId">[],
  size?: RoomSize
): Composition {
  const spec = roomSpec(room, size)
  const c = new Composer(room, spec)
  const byCat: Picks = new Map()
  const seen = new Set<string>()
  for (const { productId } of picks) {
    const p = PRODUCTS.get(productId)
    if (!p || seen.has(productId)) continue
    seen.add(productId)
    byCat.set(p.category, [...(byCat.get(p.category) ?? []), p])
  }
  const dressing = byCat.get("curtain")?.map(isBlind)
  if (dressing?.includes(false)) c.dress("curtain")
  if (dressing?.includes(true)) c.dress("blind")
  const plan = PLANS[room] ?? []
  for (const step of [
    ...plan,
    ...ANY.filter((g) => !plan.includes(g)),
    ...LAST,
  ])
    if (byCat.size) step(c, byCat)
    else if (room === "kitchen" && step === kitchen) step(c, byCat)
    else if (room === "bathroom" && step === wash) step(c, byCat)
  for (const list of byCat.values())
    for (const p of list) if (!c.corner(p)) c.missing.push(p.id)
  return { spec, placed: c.placed, missing: [...new Set(c.missing)] }
}

export function applyLayout(
  composition: Composition,
  layout?: PlacedOverride[] | null
): Composition {
  if (!layout?.length) return composition
  const byKey = new Map(layout.map((o) => [o.key, o]))
  const placed = composition.placed.flatMap((p): Placed[] => {
    const o = byKey.get(p.key)
    if (!o) return [p]
    byKey.delete(p.key)
    if (o.gone) return []
    const size =
      o.turn % 2 === p.turn % 2
        ? { w: p.w, d: p.d, h: p.h }
        : { w: p.d, d: p.w, h: p.h }
    return [{ ...p, ...size, x: o.x, y: o.y, z: o.z, turn: o.turn }]
  })
  for (const o of byKey.values()) {
    const product = o.productId && PRODUCTS.get(o.productId)
    if (!product || o.gone) continue
    placed.push(extra(product, o))
  }
  return clearCurtains({ ...composition, placed })
}

function extra(product: Product, o: PlacedOverride): Placed {
  return {
    key: o.key,
    productId: product.id,
    mount:
      product.category === "rug"
        ? "rug"
        : product.placement === "wallMount"
          ? "wall"
          : product.placement === "ceiling"
            ? "ceiling"
            : o.y > 5
              ? "surface"
              : "floor",
    turn: o.turn,
    x: o.x,
    y: o.y,
    z: o.z,
    ...turned(product.dims, o.turn),
  }
}

export function layoutDiff(
  original: Composition,
  current: Composition
): PlacedOverride[] {
  const base = new Map(original.placed.map((p) => [p.key, p]))
  const now = new Set(current.placed.map((p) => p.key))
  const out: PlacedOverride[] = []
  for (const p of current.placed) {
    const o = base.get(p.key)
    if (
      o &&
      o.turn === p.turn &&
      Math.abs(o.x - p.x) < 0.05 &&
      Math.abs(o.y - p.y) < 0.05 &&
      Math.abs(o.z - p.z) < 0.05
    )
      continue
    out.push({
      key: p.key,
      ...(o ? {} : { productId: p.productId }),
      x: p.x,
      y: p.y,
      z: p.z,
      turn: p.turn,
    })
  }
  for (const [key, p] of base)
    if (!now.has(key))
      out.push({ key, x: p.x, y: p.y, z: p.z, turn: p.turn, gone: true })
  return out
}

export function quantities(composition: Composition) {
  const out = new Map<string, number>()
  for (const p of composition.placed)
    out.set(p.productId, (out.get(p.productId) ?? 0) + 1)
  return out
}

export interface Report {
  pieces: number
  clashes: [string, string][]
  outside: string[]
  blockedDoor: string[]
  coveredWindows: string[]
  floating: string[]
  intoCurtains: string[]
  walkable: number
}

const PASSABLE: Category[] = [
  "dining-chair",
  "desk-chair",
  "bar-stool",
  "stool",
]

export function inspect(composition: Composition): Report {
  const { spec, placed } = composition
  const solid = placed.filter((p) => p.mount !== "rug")
  const report: Report = {
    pieces: placed.length,
    clashes: [],
    outside: [],
    blockedDoor: [],
    coveredWindows: [],
    floating: [],
    intoCurtains: [],
    walkable: 1,
  }
  const cat = (p: Placed) => PRODUCTS.get(p.productId)?.category
  for (const [i, a] of solid.entries()) {
    const ba = boxOf(a)
    if (
      ba.x0 < -1 ||
      ba.z0 < -1 ||
      ba.x1 > spec.w + 1 ||
      ba.z1 > spec.d + 1 ||
      (!spec.outdoor && ba.y1 > 252)
    )
      report.outside.push(a.productId)
    for (const b of solid.slice(i + 1)) {
      if (!overlaps(ba, boxOf(b), 3)) continue
      const pair = [cat(a), cat(b)]
      const tucked =
        pair.some((k) => PASSABLE.includes(k!) || k === "high-chair") &&
        pair.some((k) =>
          [
            "dining-table",
            "desk",
            "bar",
            "dressing-table",
            "side-table",
            "coffee-table",
          ].includes(k!)
        )
      if (pair.includes("curtain")) {
        report.intoCurtains.push(
          cat(a) === "curtain" ? b.productId : a.productId
        )
        continue
      }
      const soft = pair.includes("cushion")
      const on = (p: Placed, host: Placed) => {
        const top = PRODUCTS.get(host.productId)?.top?.y
        return (
          p.mount === "surface" && top !== undefined && p.y >= host.y + top - 1
        )
      }
      if (!tucked && !soft && !on(a, b) && !on(b, a))
        report.clashes.push([a.productId, b.productId])
    }
  }
  for (const o of spec.openings) {
    for (const p of solid) {
      const b = boxOf(p)
      const [near, from, to] =
        o.side === "back"
          ? [b.z0 < (o.kind === "window" ? 45 : 75), b.x0, b.x1]
          : o.side === "front"
            ? [b.z1 > spec.d - (o.kind === "window" ? 45 : 75), b.x0, b.x1]
            : o.side === "left"
              ? [b.x0 < (o.kind === "window" ? 45 : 75), b.z0, b.z1]
              : [b.x1 > spec.w - (o.kind === "window" ? 45 : 75), b.z0, b.z1]
      if (!near || p.mount === "ceiling") continue
      const wide = Math.min(to, o.at + o.w / 2) - Math.max(from, o.at - o.w / 2)
      if (wide < 6 || cat(p) === "curtain") continue
      if (o.kind !== "window") {
        if (b.y0 < 200) report.blockedDoor.push(p.productId)
      } else if (
        p.mount !== "surface" &&
        b.y1 > o.sill + 25 &&
        b.y0 < o.sill + o.h &&
        wide > o.w * 0.3
      )
        report.coveredWindows.push(p.productId)
    }
  }
  for (const p of placed) {
    if (p.mount !== "surface") continue
    const cx = p.x + p.w / 2
    const cz = p.z + p.d / 2
    const held = placed.some(
      (h) =>
        h !== p &&
        h.y < p.y &&
        cx >= h.x - 1 &&
        cx <= h.x + h.w + 1 &&
        cz >= h.z - 1 &&
        cz <= h.z + h.d + 1
    )
    if (!held) report.floating.push(p.productId)
  }
  report.walkable = reach(composition)
  return report
}

function reach({ spec, placed }: Composition) {
  const cell = 10
  const [nx, nz] = [Math.floor(spec.w / cell), Math.floor(spec.d / cell)]
  const grid = new Uint8Array(nx * nz)
  const body = 22
  for (const p of placed) {
    if (p.mount === "rug" || p.y > 120 || p.h < 3) continue
    if (PASSABLE.includes(PRODUCTS.get(p.productId)?.category as Category))
      continue
    const b = boxOf(p)
    for (
      let i = Math.max(0, Math.floor((b.x0 - body) / cell));
      i < Math.min(nx, Math.ceil((b.x1 + body) / cell));
      i++
    )
      for (
        let k = Math.max(0, Math.floor((b.z0 - body) / cell));
        k < Math.min(nz, Math.ceil((b.z1 + body) / cell));
        k++
      )
        grid[k * nx + i] = 1
  }
  const door = spec.openings.find((o) => o.kind !== "window")
  if (!door) return 1
  const at = Math.min(nx - 1, Math.max(0, Math.round(door.at / cell)))
  const start = door.side === "back" ? at : (nz - 1) * nx + at
  const open = grid.reduce((s, v) => s + (v ? 0 : 1), 0)
  if (!open) return 0
  const seen = new Uint8Array(nx * nz)
  const queue = [start]
  seen[start] = 1
  let hit = 0
  while (queue.length) {
    const at2 = queue.pop()!
    if (!grid[at2]) hit++
    const [i, k] = [at2 % nx, Math.floor(at2 / nx)]
    for (const [di, dk] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [a, b] = [i + di, k + dk]
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue
      const n = b * nx + a
      if (seen[n] || (grid[n] && at2 !== start)) continue
      seen[n] = 1
      queue.push(n)
    }
  }
  return hit / open
}
