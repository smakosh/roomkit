import { PRODUCTS } from "../catalog"
import type { SofaSpec } from "../model/sofa"
import type { Category, Product, Size, Turn } from "../types"
import { DRESS, type Composer, type WallWish } from "./composer"
import { lengthOf, WALL, type Opening, type Side } from "./room"
import {
  boxOf,
  centre,
  FACING,
  localPoint,
  overlaps,
  turned,
  turnFor,
  type Mount,
  type Placed,
} from "./types"

export type Picks = Map<Category, Product[]>

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(lo, hi), Math.max(lo, v))
const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i)
const opposite = (t: Turn) => ((t + 2) % 4) as Turn
const flip = (t: Turn, k: number) => ((t + k + 4) % 4) as Turn

export function take(picks: Picks, ...cats: Category[]) {
  const out: Product[] = []
  for (const c of cats) {
    out.push(...(picks.get(c) ?? []))
    picks.delete(c)
  }
  return out
}

const fx = (id: string) => PRODUCTS.get(`fx-${id}`)!

interface Seating {
  main: number
  shift: number
  open: number
}

export function seatingOf(p: Product): Seating {
  const s = p.spec as SofaSpec
  const { w, d } = p.dims
  if (s.family !== "sofa" || s.layout === "straight")
    return { main: d, shift: 0, open: w }
  const main = clamp(s.depth ?? 95, 60, d - 25)
  const side = clamp(s.side ?? 92, 55, w * 0.62)
  const left = s.layout.endsWith("left") || s.layout === "u"
  const right = s.layout.endsWith("right") || s.layout === "u"
  const open = w - (left ? side : 0) - (right ? side : 0)
  return { main, shift: ((left ? 1 : 0) - (right ? 1 : 0)) * (side / 2), open }
}

function tv(c: Composer, host: Placed): Placed | null {
  const set = fx("tv")
  const width = clamp(host.w > host.d ? host.w * 0.7 : host.d * 0.7, 72, 145)
  const k = width / set.dims.w
  const size: Size = {
    w: Math.round(width),
    d: set.dims.d,
    h: Math.round(set.dims.h * k),
  }
  const product = PRODUCTS.get(host.productId)
  const y = host.y + (product?.top?.y ?? host.h)
  if (y > 115 || y + size.h > WALL - 10) return null
  const [cx, cz] = centre(host)
  const s = turned(size, host.turn)
  const at = { x: cx - s.w / 2, y, z: cz - s.d / 2, ...s }
  if (c.solids.some((q) => q !== host && overlaps(boxOf(q), boxOf(at), 2)))
    return null
  return c.put(set, "surface", host.turn, at.x, y, at.z, s)
}

const screenFor = (desk: Product) =>
  fx(desk.dims.w >= 110 ? "monitor" : "laptop")

// Your own TV or screen, in the size that suits what it stands on.
export function gadget(c: Composer, host: Placed): Placed | null {
  const product = PRODUCTS.get(host.productId)!
  return product.category === "desk"
    ? onTop(c, screenFor(product), host, 0)
    : tv(c, host)
}

export function lounge(c: Composer, picks: Picks) {
  const [media] = take(picks, "media")
  const [sofa] = take(picks, "sofa")
  const { w: W, d: D } = c.spec
  let seat: Placed | null = null
  let unit: Placed | null = null
  if (sofa && media) {
    const plans: { side: Side; cost: number }[] = [
      { side: "left", cost: 0 },
      { side: "back", cost: 14 },
      { side: "right", cost: 30 },
    ]
    const ranked = plans
      .map((p) => {
        const across = p.side === "back" ? D : W
        const along = lengthOf(c.spec, p.side)
        const gap = across - media.dims.d - sofa.dims.d
        let cost = p.cost
        if (gap < 130) cost += (130 - gap) * 2
        if (gap > 340) cost += (gap - 340) * 0.2
        if (sofa.dims.w > along - 60) cost += (sofa.dims.w - along + 60) * 3
        if (media.dims.w > along - 10) cost += 400
        cost +=
          c.covers(
            p.side,
            along / 2 - media.dims.w / 2,
            along / 2 + media.dims.w / 2,
            media.dims.h + 70
          ) * 0.5
        return { ...p, cost }
      })
      .sort((a, b) => a.cost - b.cost)
    for (const { side } of ranked) {
      unit = c.onWall(media, {
        sides: { [side]: 0 },
        middle: 1.4,
        front: 60,
      })
      if (!unit) continue
      const facing = opposite(unit.turn)
      const [mx, mz] = centre(unit)
      const [fx1, fz1] = FACING[unit.turn]
      const across = side === "back" ? D : W
      const far = across - media.dims.d - 1
      const view = clamp(far - sofa.dims.d, 0, 300)
      const back = far - view - sofa.dims.d
      const reach =
        media.dims.d +
        1 +
        (back > 75 ? view : far - sofa.dims.d - 1) +
        sofa.dims.d / 2
      const from = side === "right" ? W - reach : reach
      const cx = fx1 ? from : mx
      const cz = fz1 ? reach : mz
      seat = c.at(sofa, facing, cx, cz, { slide: 140 })
      if (seat) break
      c.remove(unit)
      unit = null
    }
    if (!seat) unit ??= c.onWall(media, { middle: 1, front: 50 })
  } else if (media) unit = c.onWall(media, { middle: 1, front: 60 })
  if (sofa && !seat)
    seat =
      c.onWall(sofa, {
        sides: { back: 0, left: 10, right: 34 },
        middle: 1.2,
        front: 90,
        door: 0.6,
      }) ?? null
  if (sofa && !seat) c.missing.push(sofa.id)
  if (media && !unit) c.missing.push(media.id)
  if (unit && (c.room === "living" || c.room === "studio")) tv(c, unit)
  if (seat && sofa) c.reserve(seat, 35, 0, LOW)
  around(c, picks, seat, sofa, unit)
}

const LOW: Category[] = [
  "coffee-table",
  "ottoman",
  "rug",
  "side-table",
  "armchair",
  "lamp-floor",
]

function around(
  c: Composer,
  picks: Picks,
  seat: Placed | null,
  sofa: Product | undefined,
  unit: Placed | null
) {
  const [table, ...spare] = take(picks, "coffee-table")
  const chairs = take(picks, "armchair", "lounger")
  const [ottoman, ...stools] = take(picks, "ottoman")
  if (!seat && chairs.length) {
    const first = chairs.shift()!
    const placed =
      c.onWall(first, {
        sides: { back: 0, left: 6 },
        window: 0.5,
        front: 60,
        door: 0.8,
      }) ?? c.corner(first)
    if (placed) {
      seat = placed
      sofa = first
      c.reserve(placed, 40, 0, LOW)
    } else c.missing.push(first.id)
  }
  let hub: Placed | null = null
  if (seat && sofa) {
    const { main, shift } = seatingOf(sofa)
    const depth = sofa.dims.d
    const spot = (gap: number, deep: number) =>
      localPoint(seat!, [shift, -depth / 2 + main + gap + deep / 2])
    if (table) {
      const wide = table.dims.w >= table.dims.d
      const turn = wide ? seat.turn : flip(seat.turn, 1)
      const deep = Math.min(table.dims.w, table.dims.d)

      const [x, z] = spot(38, deep)
      hub = c.at(table, turn, x, z, { slide: 40 })
      if (!hub) hub = c.search(table, [turn], [x, z], 24)
      if (!hub) c.missing.push(table.id)
    }
    if (ottoman) {
      const [x, z] = hub
        ? localPoint(seat, [
            shift + (chairs.length ? -1 : 1) * (sofa.dims.w / 2 + 6),
            -depth / 2 + main + 46 + ottoman.dims.d / 2,
          ])
        : spot(34, ottoman.dims.d)
      const o =
        c.at(ottoman, seat.turn, x, z, { slide: 70 }) ??
        c.search(ottoman, [seat.turn], [x, z], 14)
      if (!o) c.missing.push(ottoman.id)
      else hub ??= o
    }
  } else {
    if (table) {
      const t = c.search(table, [0, 1], [c.spec.w / 2, c.spec.d / 2], 40)
      if (t) hub = t
      else c.missing.push(table.id)
    }
    if (ottoman) stools.unshift(ottoman)
  }
  for (const chair of chairs)
    if (!armchair(c, chair, seat, sofa, hub, unit)) c.missing.push(chair.id)
  for (const p of [...spare, ...stools])
    if (!c.corner(p) && !c.search(p, [0], [c.spec.w / 2, c.spec.d / 2], 20))
      c.missing.push(p.id)
}

function armchair(
  c: Composer,
  chair: Product,
  seat: Placed | null,
  sofa: Product | undefined,
  hub: Placed | null,
  unit: Placed | null
): Placed | null {
  const { w, d } = chair.dims
  const tries: { turn: Turn; x: number; z: number; cost: number }[] = []
  if (seat && sofa) {
    const { main, shift } = seatingOf(sofa)
    const depth = sofa.dims.d
    const deep = hub ? Math.min(hub.w, hub.d) : 60
    const wide = hub ? Math.max(hub.w, hub.d) : 90
    const mid = -depth / 2 + main + 38 + deep / 2
    for (const side of [-1, 1] as const) {
      const clearOf = Math.max(wide / 2 + 36, sofa.dims.w / 2 - w * 0.2)
      const [x, z] = localPoint(seat, [shift + side * (clearOf + d / 2), mid])
      tries.push({ turn: flip(seat.turn, side > 0 ? 3 : 1), x, z, cost: 0 })
      const [ax, az] = localPoint(seat, [
        side * (sofa.dims.w / 2 + 30 + w / 2),
        -depth / 2 + d / 2 + 6,
      ])
      tries.push({ turn: seat.turn, x: ax, z: az, cost: 26 })
    }
    if (!unit) {
      const [x, z] = localPoint(seat, [
        shift,
        -depth / 2 + main + 38 + deep + 40 + d / 2,
      ])
      tries.push({ turn: opposite(seat.turn), x, z, cost: 14 })
    }
  }
  let best: (typeof tries)[number] | null = null
  for (const t of tries) {
    const s = turned(chair.dims, t.turn)
    for (const [dx, dz, c2] of [
      [0, 0, 0],
      [20, 0, 4],
      [-20, 0, 4],
      [0, 20, 4],
      [0, -20, 4],
      [40, 0, 9],
      [-40, 0, 9],
      [0, 40, 9],
      [0, -40, 9],
    ]) {
      const b = boxOf({
        x: t.x + dx - s.w / 2,
        y: 0,
        z: t.z + dz - s.d / 2,
        ...s,
      })
      if (!c.clear(b, "armchair")) continue
      const cost = t.cost + c2 + c.crowd(b, "armchair") * 0.01
      if (!best || cost < best.cost)
        best = { turn: t.turn, x: t.x + dx, z: t.z + dz, cost }
    }
  }
  if (best) return c.at(chair, best.turn, best.x, best.z)
  return c.corner(chair, seat ?? undefined)
}

export function sleep(c: Composer, picks: Picks) {
  for (const bed of take(picks, "bed", "crib")) {
    const kids = c.room === "kids" || c.room === "nursery"
    const single = bed.dims.w <= 125
    const day = bed.spec.family === "bed" && bed.spec.kind === "day"
    const placed = c.onWall(bed, {
      sides: day
        ? { left: 0, back: 6 }
        : { back: 0, left: c.room === "studio" ? 4 : 16 },
      middle: day || single || c.room === "studio" ? 0 : 1.5,
      end: single || day || c.room === "studio" ? 0.8 : 0,
      front: 65,
      door: 1.2,
    })
    if (!placed) {
      c.missing.push(bed.id)
      continue
    }
    const side = c.sideOf(placed)!
    if (!single && !day)
      c.reserve(placed, 0, 55, [
        "nightstand",
        "rug",
        "lamp-floor",
        "side-table",
        "armchair",
      ])
    const tables = take(picks, "nightstand")
    const head = 2
    for (const [i, table] of tables.entries()) {
      const both = tables.length === 1 && bed.dims.w >= 130 && !kids
      const [lo, hi] = c.span(placed, side)
      const len = lengthOf(c.spec, side)
      const spots = [lo - 4 - table.dims.w, hi + 4].filter(
        (t) => t >= 0 && t + table.dims.w <= len
      )
      let done = 0
      for (const t of i ? spots.reverse() : spots) {
        const turn = turnFor[side]
        const s = turned(table.dims, turn)
        const [x, z] =
          side === "back"
            ? [t, head]
            : side === "left"
              ? [head, t]
              : side === "front"
                ? [t, c.spec.d - head - s.d]
                : [c.spec.w - head - s.w, t]
        if (!c.clear(boxOf({ x, y: 0, z, ...s }), "nightstand")) continue
        c.put(table, "floor", turn, x, 0, z, s)
        done++
        if (!both) break
      }
      if (
        !done &&
        !c.onWall(table, { near: [{ to: placed, gap: 4, pull: 1 }] })
      )
        c.missing.push(table.id)
    }
    for (const p of take(
      picks,
      "bench",
      ...(kids ? [] : (["ottoman"] as const))
    )) {
      const [x, z] = localPoint(placed, [
        0,
        bed.dims.d / 2 + 6 + Math.min(p.dims.d, p.dims.w) / 2,
      ])
      const wide = p.dims.w >= p.dims.d
      const spot = c.at(p, wide ? placed.turn : flip(placed.turn, 1), x, z)
      if (!spot && !c.onWall(p, { front: 50 }) && !c.corner(p))
        c.missing.push(p.id)
    }
  }
}

export function work(c: Composer, picks: Picks) {
  const seats = take(picks, "desk-chair")
  const stands = take(picks, "computer")
  for (const [i, desk] of take(picks, "desk", "dressing-table").entries()) {
    const vanity = desk.category === "dressing-table"
    const placed = c.onWall(desk, {
      sides: { back: 0, left: 4, right: 46 },
      window: vanity ? 0.4 : 1.1,
      front: 85,
      door: 0.4,
    })
    if (!placed) {
      c.missing.push(desk.id)
      continue
    }
    const chair = seats.shift()
    if (chair) tuck(c, chair, placed)
    if (!vanity && !i) {
      onTop(c, stands.shift() ?? screenFor(desk), placed, 0)
    }
  }
  for (const chair of seats) {
    const table = c.first("dining-table", "desk")
    if (!(table && tuck(c, chair, table)) && !c.corner(chair))
      c.missing.push(chair.id)
  }
}

function tuck(c: Composer, chair: Product, desk: Placed) {
  const deep = chair.dims.d
  const product = PRODUCTS.get(desk.productId)!
  let shift = 0
  const s = product.spec
  if (s.family === "table" && s.units && s.units.side !== "both")
    shift = (s.units.side === "left" ? 1 : -1) * (s.units.width / 2)
  const [x, z] = localPoint(desk, [
    shift,
    product.dims.d / 2 + deep / 2 - Math.min(18, deep * 0.3),
  ])
  return c.at(chair, opposite(desk.turn), x, z, { ignore: [desk], slide: 20 })
}

export function seatsAround(table: Product, chair: Product) {
  const { w, d } = table.dims
  const each = Math.max(chair.dims.w + 8, 54)
  const s = table.spec
  const round =
    s.family === "table" && ["round", "pebble"].includes(s.top.shape)
  if (round)
    return {
      long: 0,
      ends: 0,
      ring: clamp(Math.floor((Math.PI * (w + 20)) / (each + 14)), 2, 8),
    }
  const long = Math.max(1, Math.floor((Math.max(w, d) - 12) / each))
  return {
    long: Math.min(4, long),
    ends: Math.min(w, d) >= 72 && Math.max(w, d) >= 135 ? 1 : 0,
    ring: 0,
  }
}

function ring(c: Composer, chair: Product, table: Placed, limit: number) {
  const product = PRODUCTS.get(table.productId)!
  const seats = seatsAround(product, chair)
  const [cx, cz] = centre(table)
  const { d: deep } = chair.dims
  const inset = Math.min(16, deep * 0.28)
  const spots: { turn: Turn; x: number; z: number }[] = []
  if (seats.ring) {
    const sides: Turn[] = [2, 0, 3, 1]
    for (const turn of sides.slice(0, Math.min(4, seats.ring))) {
      const [fx1, fz1] = FACING[turn]
      const r = table.w / 2 + deep / 2 - inset
      spots.push({ turn, x: cx - fx1 * r, z: cz - fz1 * r })
    }
  } else {
    const wide = table.w >= table.d
    const [len, dep] = wide ? [table.w, table.d] : [table.d, table.w]
    for (const s of [1, -1])
      for (const i of range(seats.long)) {
        const along = ((i + 0.5) / seats.long - 0.5) * (len - 8)
        const off = s * (dep / 2 + deep / 2 - inset)
        spots.push(
          wide
            ? { turn: s > 0 ? 2 : 0, x: cx + along, z: cz + off }
            : { turn: s > 0 ? 3 : 1, x: cx + off, z: cz + along }
        )
      }
    if (seats.ends)
      for (const s of [1, -1]) {
        const off = s * (len / 2 + deep / 2 - inset)
        spots.push(
          wide
            ? { turn: s > 0 ? 3 : 1, x: cx + off, z: cz }
            : { turn: s > 0 ? 2 : 0, x: cx, z: cz + off }
        )
      }
  }
  let done = 0
  for (const s of spots) {
    if (done >= limit) break
    if (c.at(chair, s.turn, s.x, s.z, { ignore: [table] })) done++
  }
  return done
}

export function dine(c: Composer, picks: Picks) {
  const chairs = take(picks, "dining-chair")
  const high = take(picks, "high-chair")
  const tables = take(picks, "dining-table")
  const { w: W, d: D } = c.spec
  for (const table of tables) {
    const chair = chairs[0]
    const margin = chair ? chair.dims.d + 14 : 55
    const across = table.dims.w >= table.dims.d
    const turns: Turn[] = W >= D === across ? [0, 1] : [1, 0]
    const target = freeSpot(c, table)
    let placed: Placed | null = null
    for (const m of [margin, margin * 0.7, 30, 8]) {
      placed = c.search(table, turns, target, m)
      if (placed) break
    }
    if (!placed) {
      c.missing.push(table.id)
      continue
    }
    if (chair) {
      const n = ring(c, chair, placed, 6)
      if (n) chairs.shift()
    }
    c.zones.push({
      ...c.trim({
        x0: placed.x - 55,
        x1: placed.x + placed.w + 55,
        z0: placed.z - 55,
        z1: placed.z + placed.d + 55,
        y0: 0,
        y1: 120,
      }),
      owner: placed.key,
      friends: ["dining-chair", "high-chair", "rug", "desk-chair"],
    })
  }
  for (const chair of [...chairs, ...high]) {
    const table = c.first(
      "dining-table",
      "bar",
      "side-table",
      "coffee-table",
      "desk"
    )
    if (table) {
      const [cx, cz] = centre(table)
      const spots: [Turn, number, number][] = [
        [3, table.x + table.w + chair.dims.d / 2 - 8, cz],
        [1, table.x - chair.dims.d / 2 + 8, cz],
        [2, cx, table.z + table.d + chair.dims.d / 2 - 8],
        [0, cx, table.z - chair.dims.d / 2 + 8],
      ]
      const want = chair.category === "high-chair" ? 1 : 2
      let done = 0
      for (const [turn, x, z] of spots) {
        if (done >= want) break
        if (c.at(chair, turn, x, z, { ignore: [table] })) done++
      }
      if (done) continue
    }
    if (!c.corner(chair)) c.missing.push(chair.id)
  }
}

function freeSpot(c: Composer, p: Product): [number, number] {
  const { w: W, d: D } = c.spec
  if (!c.solids.length || c.room === "dining") return [W / 2, D / 2]
  let best: [number, number] = [W / 2, D / 2]
  let score = -1
  for (let x = 60; x < W - 40; x += 20)
    for (let z = 60; z < D - 40; z += 20) {
      let room = Math.min(x, z, W - x, D - z) + 30
      for (const q of c.solids) {
        if (q.y > 150) continue
        const b = boxOf(q)
        const dx = Math.max(b.x0 - x, 0, x - b.x1)
        const dz = Math.max(b.z0 - z, 0, z - b.z1)
        room = Math.min(room, Math.hypot(dx, dz))
      }
      for (const zone of c.zones)
        if (zone.hard) {
          const dx = Math.max(zone.x0 - x, 0, x - zone.x1)
          const dz = Math.max(zone.z0 - z, 0, z - zone.z1)
          room = Math.min(room, Math.hypot(dx, dz) + 20)
        }
      const s = Math.min(room, Math.max(p.dims.w, p.dims.d) / 2 + 80)
      if (s > score + 0.5) {
        score = s
        best = [x, z]
      }
    }
  return best
}

export function bar(c: Composer, picks: Picks) {
  const stools = take(picks, "bar-stool")
  for (const island of take(picks, "bar")) {
    const [x, z] = freeSpot(c, island)
    const placed =
      c.search(island, [0, 1], [c.spec.w / 2, z], 70) ??
      c.search(island, [0, 1], [x, z], 40)
    if (!placed) {
      c.missing.push(island.id)
      continue
    }
    c.reserve(placed, 60, 20, ["bar-stool", "rug"])
    const stool = stools.shift()
    if (!stool) continue
    const n = clamp(Math.floor(island.dims.w / (stool.dims.w + 14)), 1, 4)
    let done = 0
    for (const way of [1, -1]) {
      for (const i of range(n)) {
        const [sx, sz] = localPoint(placed, [
          ((i + 0.5) / n - 0.5) * island.dims.w,
          way * (island.dims.d / 2 + stool.dims.d / 2 - 10),
        ])
        const turn = way > 0 ? opposite(placed.turn) : placed.turn
        if (c.at(stool, turn, sx, sz, { ignore: [placed] })) done++
      }
      if (done) break
    }
    if (!done) c.missing.push(stool.id)
  }
  for (const s of stools) {
    const counter = c.first("counter", "sink")
    const spot = counter
      ? c.search(s, [2, 0], [centre(counter)[0], counter.z + counter.d + 60], 6)
      : c.corner(s)
    if (!spot) c.missing.push(s.id)
  }
}

export function kitchen(c: Composer, picks: Picks) {
  const wanted = c.room === "kitchen" || picks.has("stove") || picks.has("sink")
  if (!wanted) return
  const full = c.room === "kitchen"
  const [sink = full ? fx("sink") : undefined] = take(picks, "sink")
  const [stove = full ? fx("stove") : undefined] = take(picks, "stove")
  const cold = take(picks, "fridge")
  if (full && !cold.length) cold.push(fx("fridge"))
  const larder = take(picks, "pantry")
  const counters = take(picks, "counter")
  const gear = take(picks, "appliance")
  const under = gear.filter((p) => restOf(p).mount === "floor")
  const uppers = take(picks, "upper-cabinet")
  const [hood] = take(picks, "hood")
  const W = c.spec.w
  const unit = counters[0] ?? fx("counter")
  const talls = [...cold, ...larder]
  const base = [...under, ...(sink ? [sink] : []), ...(stove ? [stove] : [])]
  const need = (list: Product[]) => list.reduce((s, p) => s + p.dims.w, 0)
  const aside: Product[] = []
  while (talls.length && need(talls) + need(base) + 60 > W - 6)
    aside.push(talls.pop()!)
  const pane = c.windows("back")[0]
  let x = 0
  const put = (p: Product, at: number, size: Size = p.dims) =>
    c.put(p, "floor", 0, at, 0, 0, size)
  for (const p of talls) {
    put(p, x)
    x += p.dims.w
  }
  const start = x
  const end = W
  const spans: { x: number; w: number }[] = []
  const place = (p: Product, want: number) => {
    const { w } = p.dims
    const taken = (x: number) =>
      x < start - 0.1 ||
      x + w > end + 0.1 ||
      spans.some((s) => x < s.x + s.w - 0.1 && x + w > s.x + 0.1)
    const at = [
      clamp(want, start, end - w),
      ...spans.flatMap((s) => [s.x + s.w, s.x - w]),
      start,
      end - w,
    ]
      .filter((x) => !taken(x))
      .sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]
    if (at === undefined) return null
    spans.push({ x: at, w: p.dims.w })
    return put(p, at)
  }
  let basin: Placed | null = null
  if (sink) {
    basin = place(sink, (pane?.at ?? (start + end) / 2) - sink.dims.w / 2)
    if (!basin) c.missing.push(sink.id)
  }
  for (const p of under)
    if (!place(p, basin ? basin.x + basin.w : start)) c.missing.push(p.id)
  let hob: Placed | null = null
  if (stove) {
    const right = basin ? basin.x + basin.w + 60 : (start + end) / 2
    const left = basin ? basin.x - 60 - stove.dims.w : start + 40
    const roomy = end - right - stove.dims.w >= 30 || left < start
    hob = place(stove, roomy ? right : left)
    if (!hob) c.missing.push(stove.id)
  }
  spans.sort((a, b) => a.x - b.x)
  const holes: { x: number; w: number }[] = []
  let cursor = start
  for (const s of spans) {
    if (s.x - cursor > 1) holes.push({ x: cursor, w: s.x - cursor })
    cursor = Math.max(cursor, s.x + s.w)
  }
  if (end - cursor > 1) holes.push({ x: cursor, w: end - cursor })
  let bought = 0
  for (const h of holes) {
    let at = h.x
    let left = h.w
    while (counters.length && left >= unit.dims.w - 0.5 && bought < 5) {
      const p = counters[bought % counters.length]
      if (p.dims.w > left + 0.5) break
      put(p, at)
      at += p.dims.w
      left -= p.dims.w
      bought++
    }
    if (left > 3) {
      const n = Math.max(1, Math.round(left / 60))
      for (const i of range(n)) {
        const f = fx("counter")
        put(f, at + (left / n) * i, { ...f.dims, w: left / n })
      }
    }
  }
  if (counters.length && !bought) {
    const spot = c.onWall(unit, { sides: { left: 0, right: 30 }, front: 80 })
    if (!spot) c.missing.push(unit.id)
  }
  for (const p of aside)
    if (
      !c.onWall(p, {
        sides: { left: 0, right: 26, back: 6 },
        end: 1,
        front: 70,
      })
    )
      c.missing.push(p.id)
  c.zones.push({
    ...c.strip("back", 0, W, 64 + 85),
    owner: "run",
    friends: ["bar-stool", "rug"],
  })
  if (hood) {
    const h = hob
    const y = h ? Math.min(150, WALL - hood.dims.h - 2) : 150
    const spot = h && c.hang(hood, "back", h.x + h.w / 2, y, hood.dims)
    if (!spot) c.missing.push(hood.id)
  }
  if (uppers.length) {
    const [p] = uppers
    const y = clamp(142, 130, WALL - p.dims.h - 4)
    let done = 0
    const reach = [...range(Math.floor((W - start) / 10))].map(
      (i) => start + i * 10
    )
    for (const at of reach) {
      if (done >= 4) break
      if (at + p.dims.w > W + 0.5) break
      if (c.hang(p, "back", at + p.dims.w / 2, y)) done++
    }
    if (!done) c.missing.push(p.id)
    for (const q of uppers.slice(1))
      picks.set("upper-cabinet", [...(picks.get("upper-cabinet") ?? []), q])
  }
  for (const p of gear.filter((g) => !under.includes(g))) {
    const host = c
      .all("counter")
      .filter((q) => q.w >= p.dims.w - 6)
      .sort((a, b) => a.x - b.x)[0]
    if (!host || !onTop(c, p, host, 0)) c.missing.push(p.id)
  }
}

export function wash(c: Composer, picks: Picks) {
  if (c.room !== "bathroom") return
  const [vanity] = take(picks, "vanity")
  const tubs = take(picks, "bathtub", "shower")
  const loos = take(picks, "toilet")
  const { w: W, d: D } = c.spec
  const wet = tubs[0] ?? (D >= 240 && W >= 280 ? fx("bathtub") : fx("shower"))
  let tub: Placed | null = null
  if (wet.category === "bathtub") {
    const long = wet.dims
    if (long.w <= D - 4) tub = c.put(wet, "floor", 1, 0, 0, 0, turned(long, 1))
    else tub = c.onWall(wet, { sides: { back: 0 }, end: 1 })
  } else tub = c.put(wet, "floor", 0, 0, 0, 0)
  if (tub) c.reserve(tub, 45, 0, ["rug"])
  const loo = loos[0] ?? fx("toilet")
  const basin =
    vanity &&
    c.onWall(vanity, {
      sides: { back: 0, right: 30, left: 24 },
      middle: 0.8,
      front: 70,
      lift: restOf(vanity).y,
    })
  if (vanity && !basin) c.missing.push(vanity.id)

  const toilet =
    c.onWall(loo, {
      sides: { back: 0, right: 12 },
      front: 60,
      near: basin ? [{ to: basin, gap: 24, pull: 0.6 }] : [],
      window: 0.3,
    }) ?? c.search(loo, [0, 3], [W * 0.8, 60], 6)
  if (toilet) c.reserve(toilet, 0, 18, ["bin", "basket"])
}

const TALL_FIRST: Category[] = [
  "wardrobe",
  "pantry",
  "shelving",
  "sideboard",
  "dresser",
  "shoe-storage",
  "vanity",
  "bench",
  "play",
  "cart",
  "laundry",
  "grill",
]

const isHung = ({ spec }: Product) =>
  spec.family === "case" && spec.base?.type === "wall"

const stands = ({ dims, spec }: Product) =>
  dims.h > 125 || (spec.family === "mirror" && Boolean(spec.stand))

// Small enough for a shelf or a sideboard.
export const isSmall = ({ dims }: Product) => dims.h < 45 && dims.w < 45

// What a product rests on by nature, and how high above the floor.
export function restOf(p: Product): { mount: Mount; y: number } {
  const { h, d } = p.dims
  if (p.category === "rug") return { mount: "rug", y: 0 }
  if (p.placement === "ceiling") return { mount: "ceiling", y: WALL - h }
  if (p.category === "appliance" && h > 70) return { mount: "floor", y: 0 }
  if (p.placement === "surface") return { mount: "surface", y: 0 }
  if (p.category === "vanity")
    return { mount: "floor", y: isHung(p) ? clamp(88 - h, 12, 60) : 0 }
  if (isHung(p) && TALL_FIRST.includes(p.category)) {
    const want = h > 150 ? 20 : p.category === "shelving" ? 95 : 34
    const y = clamp(want, 0, WALL - h - 8)
    return { mount: y < 60 ? "floor" : "wall", y }
  }
  const leans = p.category === "mirror" && stands(p)
  const tall = p.category === "bath-storage" && h > 130
  if (p.placement !== "wallMount" || tall || (leans && d > 12))
    return { mount: "floor", y: 0 }
  return {
    mount: "wall",
    y: leans ? 4 : clamp(150 - h / 2, 3, WALL - h - 6),
  }
}

export function washer(c: Composer) {
  c.onWall(fx("washer"), { sides: { back: 0 }, end: 1, front: 70 })
}

export function storage(c: Composer, picks: Picks) {
  const wishes: Partial<Record<Category, WallWish>> = {
    wardrobe: {
      sides: { left: 0, back: 2, right: 40 },
      end: 0.9,
      front: 75,
      door: -0.3,
    },
    pantry: { sides: { back: 0, left: 2 }, end: 0.8, front: 70 },
    shelving: { sides: { back: 0, left: 2, right: 40 }, end: 0.5, front: 45 },
    sideboard: {
      sides: { left: 0, back: 2, right: 34 },
      middle: 0.5,
      front: 60,
    },
    dresser: { sides: { left: 0, back: 4, right: 34 }, middle: 0.4, front: 70 },
    "shoe-storage": { sides: { back: 0, left: 4 }, middle: 0.3, front: 60 },
    bench: { sides: { back: 0, left: 2 }, middle: 0.3, front: 50 },
    vanity: { sides: { back: 0, left: 4 }, front: 60 },
    cart: { sides: { back: 0, left: 0, right: 20 }, end: 0.4 },
    play: { sides: { back: 0, left: 2 }, front: 60 },
    laundry: { sides: { back: 0, left: 4 }, end: 0.3, front: 50 },
    grill: { sides: { back: 0, left: 6 }, middle: 0.3, front: 80 },
  }
  for (const cat of TALL_FIRST)
    for (const p of take(picks, cat)) {
      const { mount, y } = restOf(p)
      if (y && cat !== "vanity") {
        const slot = c
          .slots(p, { ...wishes[cat]!, front: 40, lift: y })
          .find((s) => !c.covers(s.side, s.at, s.at + p.dims.w, y + p.dims.h))
        if (slot) {
          c.put(p, mount, slot.turn, slot.x, y, slot.z, slot.size)
          continue
        }
      }
      const loose = cat === "play" && p.dims.w < 60
      const copies =
        cat === "wardrobe" && c.room === "closet" && p.dims.w < 130 ? 2 : 1
      const spots = range(copies).map(() =>
        loose ? c.corner(p) : c.onWall(p, wishes[cat])
      )
      if (!spots.some(Boolean) && !c.corner(p)) c.missing.push(p.id)
    }
}

export function onTop(
  c: Composer,
  p: Product,
  host: Placed,
  at: number,
  room = 0
): Placed | null {
  const h = PRODUCTS.get(host.productId)
  if (!h) return null
  const wide = host.turn % 2 ? host.d : host.w
  const full = h.top ?? { y: host.h, w: h.dims.w, d: h.dims.d, z: 0 }
  const top = { ...full, w: Math.min(full.w, wide) }
  const y = host.y + top.y
  if (y + p.dims.h > WALL - 4 || y > 190) return null
  if (host.mount === "floor" && top.y < 15) return null
  const long = p.dims.d > top.d + 4 && p.dims.w < p.dims.d
  const { w, d } = turned(p.dims, long ? 1 : 0)
  if (w > top.w + 4 || Math.min(w, d) > top.d + 6) return null
  const turn = flip(host.turn, long ? 1 : 0)
  const reach = Math.max(0, top.w / 2 - w / 2 - 3)
  const back = Math.max(0, top.d / 2 - d / 2 - 2)
  const s = turned(p.dims, turn)
  for (const k of [at, at * 0.6, -at, -at * 0.6, 0.5, -0.5, 0, 0.9, -0.9]) {
    for (const zed of [-0.5, 0, 0.4]) {
      const [x, z] = localPoint(host, [k * reach, top.z + zed * back])
      const spot = {
        x: clamp(x - s.w / 2, 0, c.spec.w - s.w),
        y,
        z: clamp(z - s.d / 2, 0, c.spec.d - s.d),
        ...s,
      }
      const b = boxOf(spot)
      if (
        c.draped(b) ||
        c.solids.some(
          (q) =>
            q !== host &&
            overlaps(boxOf(q), { ...b, x0: b.x0 - room, x1: b.x1 + room }, 0.5)
        )
      )
        continue
      return c.put(p, "surface", turn, spot.x, y, spot.z, s)
    }
  }
  return null
}

const HOSTS: Partial<Record<Category, Category[]>> = {
  "lamp-table": [
    "nightstand",
    "side-table",
    "desk",
    "dressing-table",
    "sideboard",
    "dresser",
    "shoe-storage",
    "media",
    "shelving",
    "bench",
  ],
  audio: [
    "media",
    "sideboard",
    "shelving",
    "side-table",
    "dresser",
    "desk",
    "nightstand",
  ],
  decor: [
    "coffee-table",
    "sideboard",
    "dining-table",
    "dresser",
    "shelving",
    "side-table",
    "shoe-storage",
    "media",
    "nightstand",
    "desk",
    "counter",
    "bar",
  ],
  basket: ["shelving", "bench"],
  appliance: ["counter", "sink"],
  plant: [
    "sideboard",
    "shelving",
    "dresser",
    "side-table",
    "media",
    "coffee-table",
    "desk",
    "nightstand",
    "shoe-storage",
    "counter",
  ],
  play: ["shelving", "bench", "bed"],
  computer: ["desk"],
  tv: ["media", "sideboard"],
}

export function tops(c: Composer, picks: Picks) {
  for (const cat of [
    "computer",
    "tv",
    "lamp-table",
    "audio",
    "decor",
    "appliance",
  ] as Category[])
    for (const p of take(picks, cat)) {
      if (restOf(p).mount === "floor") {
        if (!c.onWall(p, { front: 60 }) && !c.corner(p)) c.missing.push(p.id)
        continue
      }
      const order = HOSTS[cat]!
      const hosts = c.placed
        .filter((q) => q.mount === "floor" || q.mount === "wall")
        .map(
          (q) =>
            [q, order.indexOf(PRODUCTS.get(q.productId)!.category)] as const
        )
        .filter(([, i]) => i >= 0)
        .sort((a, b) => a[1] - b[1])
        .map(([q]) => q)
      const pair =
        cat === "lamp-table"
          ? hosts.filter(
              (q) => PRODUCTS.get(q.productId)!.category === "nightstand"
            )
          : []
      let done = 0
      if (pair.length === 2) for (const h of pair) if (onTop(c, p, h, 0)) done++
      if (!done)
        for (const [i, h] of hosts.entries()) {
          if (onTop(c, p, h, i % 2 ? -0.7 : 0.7)) {
            done++
            break
          }
        }
      if (!done) c.missing.push(p.id)
    }
}

export function cushions(c: Composer, picks: Picks) {
  for (const p of take(picks, "cushion")) {
    const softOf = (q: Placed) => {
      const h = PRODUCTS.get(q.productId)
      return h?.seat ?? (h?.category === "bed" ? h.top : undefined)
    }
    const host = (["sofa", "bed", "armchair", "bench"] as const)
      .flatMap((k) => c.all(k))
      .find((q) => (softOf(q)?.y ?? 0) > 15)
    const h = host && PRODUCTS.get(host.productId)
    const seat = host && softOf(host)
    if (!host || !h || !seat) {
      c.missing.push(p.id)
      continue
    }
    const bed = h.category === "bed"
    const wide = seat.w - p.dims.w
    const n = wide > 120 ? 2 : 1
    const s = turned(p.dims, host.turn)
    for (const i of range(n)) {
      const lx = n === 1 ? 0 : (i ? 1 : -1) * (wide / 2 - 4)
      const lz = bed
        ? -h.dims.d / 2 + 62
        : seat.z -
          seat.d / 2 +
          p.dims.d / 2 +
          (h.spec.family === "sofa" && h.spec.back.type === "cushion" ? 15 : 3)
      const [x, z] = localPoint(host, [lx, lz])
      c.put(
        p,
        "surface",
        host.turn,
        clamp(x - s.w / 2, 0, c.spec.w - s.w),
        seat.y - 1,
        clamp(z - s.d / 2, 0, c.spec.d - s.d),
        s
      )
    }
  }
}

export function ends(c: Composer, picks: Picks) {
  const seat = c.first("sofa", "armchair", "bed", "lounger")
  for (const p of take(picks, "side-table")) {
    const hosts = [
      c.first("sofa"),
      c.first("armchair"),
      c.first("lounger"),
      c.first("bed"),
      c.first("desk"),
    ].filter((q): q is Placed => Boolean(q))
    let spot: Placed | null = null
    for (const h of hosts) {
      const host = PRODUCTS.get(h.productId)!
      for (const side of [1, -1]) {
        const [x, z] = localPoint(h, [
          side * (host.dims.w / 2 + 5 + p.dims.w / 2),
          -host.dims.d / 2 + p.dims.d / 2 + 10,
        ])
        spot = c.at(p, h.turn, x, z, { slide: 10 })
        if (spot) break
      }
      if (spot) break
    }
    spot ??= c.onWall(p, {
      sides: { back: 0, left: 2, right: 20 },
      middle: 0.3,
      front: 30,
      near: seat ? [{ to: seat, gap: 5, pull: 0.6 }] : [],
    })
    if (!spot) c.missing.push(p.id)
  }
  for (const p of take(picks, "lamp-floor")) {
    const hosts = [
      c.first("armchair"),
      c.first("sofa"),
      c.first("lounger"),
      c.first("bed"),
      c.first("desk"),
    ].filter((q): q is Placed => Boolean(q))
    let spot: Placed | null = null
    for (const h of hosts) {
      const host = PRODUCTS.get(h.productId)!
      for (const side of [-1, 1]) {
        const [x, z] = localPoint(h, [
          side * (host.dims.w / 2 + 4 + p.dims.w / 2),
          -host.dims.d / 2 + p.dims.d / 2 + 2,
        ])
        spot = c.at(p, h.turn, x, z, { slide: 15 })
        if (spot) break
      }
      if (spot) break
    }
    spot ??= c.corner(p, seat)
    if (!spot) c.missing.push(p.id)
  }
}

export function corners(c: Composer, picks: Picks) {
  const list: Category[] = [
    "parasol",
    "coat-rack",
    "plant",
    "stool",
    "basket",
    "bin",
    "laundry",
    "play",
    "nightstand",
    "cart",
  ]
  for (const cat of list)
    for (const p of take(picks, cat)) {
      if (["plant", "basket"].includes(cat) && isSmall(p)) {
        const hosts = HOSTS[cat]!.flatMap((h) => c.all(h))
        const spot = hosts.some((h, i) => onTop(c, p, h, i % 2 ? 0.8 : -0.8))
        if (spot) continue
      }
      const near =
        cat === "bin"
          ? c.first("counter", "sink", "desk", "toilet")
          : cat === "basket"
            ? c.first("sofa", "shelving", "bed")
            : cat === "stool"
              ? c.first("vanity", "dressing-table", "bed", "sofa", "bar")
              : cat === "parasol"
                ? c.first("dining-table", "lounger", "sofa")
                : cat === "coat-rack"
                  ? c.first("shoe-storage", "bench")
                  : undefined
      if (
        !c.corner(p, near) &&
        !c.search(p, [0], [c.spec.w / 2, c.spec.d / 2], 12)
      )
        c.missing.push(p.id)
    }
}

export function rugs(c: Composer, picks: Picks) {
  for (const p of take(picks, "rug")) {
    const long = Math.max(p.dims.w, p.dims.d)
    const { w: W, d: D } = c.spec
    const mat = long < 125
    let turn: Turn = 0
    let at: readonly [number, number] = [W / 2, D / 2]
    const wideFirst = p.dims.w >= p.dims.d
    const along = (t: Turn, crosswise: boolean): Turn =>
      (wideFirst === crosswise ? t : flip(t, 1)) as Turn
    const bed = c.first("bed", "crib")
    const table = c.first("dining-table")
    const sofa = c.first("sofa")
    const hub = c.first("coffee-table")
    const lead =
      c.room === "bathroom" ? c.first("vanity", "bathtub", "shower") : undefined
    if (lead) {
      const q = PRODUCTS.get(lead.productId)!
      turn = along(lead.turn, true)
      at = localPoint(lead, [
        0,
        q.dims.d / 2 + 6 + Math.min(p.dims.w, p.dims.d) / 2,
      ])
    } else if (c.room === "entryway" || /mat$/i.test(p.type ?? "")) {
      const door = c.spec.openings.find((o) => o.kind !== "window")
      if (door && mat) {
        const [ex, ez] = c.entryPoint(door)
        const inward = door.side === "front" ? -1 : 1
        turn = along(0, true)
        at = [ex, ez + inward * (Math.min(p.dims.w, p.dims.d) / 2 + 12)]
      }
    } else if (sofa) {
      const q = PRODUCTS.get(sofa.productId)!
      const { main, shift } = seatingOf(q)
      turn = along(sofa.turn, true)
      const deep = Math.min(p.dims.w, p.dims.d)
      const under = deep > 150 ? 28 : -8
      at =
        hub && deep < 150
          ? centre(hub)
          : localPoint(sofa, [shift, -q.dims.d / 2 + main - under + deep / 2])
    } else if (bed && !mat) {
      const q = PRODUCTS.get(bed.productId)!
      if (long >= q.dims.w + 45) {
        turn = along(bed.turn, true)
        at = localPoint(bed, [0, q.dims.d * 0.16])
      } else {
        turn = along(bed.turn, false)
        const [x, z] = centre(bed)
        const side = bed.turn % 2 ? (z < D / 2 ? 1 : -1) : x < W / 2 ? 1 : -1
        at = localPoint(bed, [
          side *
            (bed.turn === 1 ? -1 : 1) *
            (q.dims.w / 2 + 8 + Math.min(p.dims.w, p.dims.d) / 2),
          q.dims.d * 0.08,
        ])
      }
    } else if (table) {
      turn = table.w >= table.d === wideFirst ? 0 : 1
      at = centre(table)
    } else {
      const desk = c.first("desk", "sink", "wardrobe")
      turn = W >= D === wideFirst ? 0 : 1
      if (desk && mat) at = localPoint(desk, [0, 95])
    }
    let size = turned(p.dims, turn)
    if (size.w > W - 6 || size.d > D - 6) {
      const other = turned(p.dims, flip(turn, 1))
      if (other.w <= W - 6 && other.d <= D - 6) {
        turn = flip(turn, 1)
        size = other
      } else {
        c.missing.push(p.id)
        continue
      }
    }
    const x = clamp(at[0] - size.w / 2, 3, W - size.w - 3)
    const z = clamp(at[1] - size.d / 2, 3, D - size.d - 3)
    c.put(p, "rug", turn, x, 0, z, size)
  }
}

export const isBlind = ({ spec }: Product) =>
  spec.family === "soft" && spec.kind !== "curtain"

export function walls(c: Composer, picks: Picks) {
  const drop = (o: Opening) => {
    const taken = c.placed.filter((p) => p.mount === "wall")
    const widths = [1, 0.7, 0.4, 0.1].map(
      (k) => o.w + DRESS.curtain.side * 2 * k
    )
    return (
      widths.find((w) => {
        const wall = c.strip(o.side, o.at - w / 2, o.at + w / 2, 12)
        return !taken.some((p) => overlaps(boxOf(p), wall))
      }) ?? widths[0]
    )
  }
  for (const p of take(picks, "curtain")) {
    const blind = isBlind(p)
    // A window takes one pair of curtains and one blind.
    const dressed = (o: Opening) =>
      c.all("curtain").some((q) => {
        const [from, to] = c.span(q, o.side)
        return (
          isBlind(PRODUCTS.get(q.productId)!) === blind &&
          c.sideOf(q) === o.side &&
          from < o.at &&
          to > o.at
        )
      })
    let done = 0
    for (const o of c.windows()) {
      if (dressed(o)) continue
      const size: Size = blind
        ? {
            w: Math.min(o.w + DRESS.blind.side * 2, 300),
            d: DRESS.blind.depth,
            h: Math.min(o.h + 12, p.dims.h),
          }
        : {
            w: drop(o),
            d: DRESS.curtain.depth,
            h: Math.min(p.dims.h, WALL - 6),
          }
      const top = blind ? o.sill + o.h + 8 : WALL - 6
      const h = blind ? size.h : top - 3
      if (
        c.hang(
          p,
          o.side,
          o.at,
          blind ? top - size.h : 3,
          { ...size, h: blind ? size.h : h },
          false
        )
      )
        done++
    }
    if (!done) c.missing.push(p.id)
  }
  const over = (
    p: Product,
    hosts: Placed[],
    y: (h: Placed) => number,
    fallback = 150
  ) => {
    for (const h of hosts) {
      const side = c.sideOf(h)
      if (!side) continue
      const [a, b] = c.span(h, side)
      const at = (a + b) / 2
      const low = y(h)
      if (low + p.dims.h > WALL - 6) continue
      const spot = c.hang(p, side, at, low)
      if (spot) return spot
    }
    return free(c, p, fallback)
  }
  const hosts = (...cats: Category[]) => cats.flatMap((k) => c.all(k))
  for (const p of take(picks, "mirror")) {
    const { mount, y } = restOf(p)
    if (mount === "floor") {
      if (!c.onWall(p, { front: 70, end: 0.3 }) && !c.corner(p))
        c.missing.push(p.id)
      continue
    }
    const spot = stands(p)
      ? free(c, p, y + p.dims.h / 2)
      : over(
          p,
          hosts(
            "vanity",
            "dressing-table",
            "shoe-storage",
            "dresser",
            "sideboard",
            "side-table"
          ),
          (h) => Math.max(h.y + c.topOf(h) + 14, 150 - p.dims.h / 2)
        )
    if (!spot) c.missing.push(p.id)
  }
  for (const p of take(picks, "hood")) {
    const y = Math.min(150, WALL - p.dims.h - 7)
    if (!over(p, hosts("stove"), () => y, y + p.dims.h / 2))
      c.missing.push(p.id)
  }
  for (const p of take(picks, "bath-storage", "upper-cabinet")) {
    if (p.dims.h > 130) {
      if (
        !c.onWall(p, {
          sides: { back: 0, left: 4, right: 12 },
          end: 0.5,
          front: 50,
        }) &&
        !c.corner(p)
      )
        c.missing.push(p.id)
      continue
    }
    const mirrored = /mirror/i.test(p.type ?? "")
    const spot = over(
      p,
      mirrored
        ? hosts("vanity")
        : hosts("toilet", "laundry", "vanity", "counter", "sink"),
      (h) => Math.max(h.y + h.h + 28, 118)
    )
    if (!spot) c.missing.push(p.id)
  }
  for (const p of take(picks, "wall-shelf")) {
    const spot = over(
      p,
      hosts(
        "desk",
        "sideboard",
        "dresser",
        "sofa",
        "shoe-storage",
        "counter",
        "bed"
      ),
      (h) => clamp(h.y + h.h + 38, 120, WALL - p.dims.h - 20)
    )
    if (!spot) c.missing.push(p.id)
  }
  for (const p of take(picks, "wall-art")) {
    const anchors = hosts(
      "sofa",
      "bed",
      "sideboard",
      "dresser",
      "shoe-storage",
      "bench",
      "desk",
      "dining-table",
      "media"
    )
    const low = (h: Placed) => {
      const tv = c.placed.some(
        (q) =>
          q.productId === "fx-tv" &&
          overlaps(
            boxOf({ ...q, y: 0, h: 10 }),
            boxOf({ ...h, y: 0, h: 10 }),
            0
          )
      )
      return tv ? 999 : Math.max(h.y + h.h + 16, 152 - p.dims.h / 2)
    }
    const spot = over(p, anchors, low)
    if (!spot) {
      c.missing.push(p.id)
      continue
    }
    const framed = p.spec.family === "decor" && p.spec.kind === "frame"
    if (p.dims.w < 42 && framed) {
      const side =
        c.sideOf({ ...spot, x: spot.x, z: spot.z } as Placed) ?? "back"
      const at = side === "back" ? spot.x + spot.w / 2 : spot.z + spot.d / 2
      for (const k of [-1, 1]) c.hang(p, side, at + k * (p.dims.w + 9), spot.y)
    }
  }
  for (const p of take(picks, "lamp-wall")) {
    const h = c.first("bed", "mirror", "vanity", "sofa", "desk")
    const side = h && c.sideOf(h)
    let done = 0
    if (h && side) {
      const [a, b] = c.span(h, side)
      const bed = PRODUCTS.get(h.productId)!.category === "bed"
      const y = bed ? 128 : clamp(h.y + h.h + 18, 150, 196)
      for (const at of bed ? [a - 22, b + 22] : [(a + b) / 2])
        if (
          at > 10 &&
          at < lengthOf(c.spec, side) - 10 &&
          c.hang(p, side, at, y)
        )
          done++
    }
    if (!done && !free(c, p, 165)) c.missing.push(p.id)
  }
}

export function free(c: Composer, p: Product, middle: number): Placed | null {
  const y = clamp(middle - p.dims.h / 2, 3, WALL - p.dims.h - 6)
  let best: { side: Side; at: number; cost: number } | null = null
  for (const [side, base] of [
    ["back", 0],
    ["left", 6],
    ["right", 60],
  ] as [Side, number][]) {
    const len = lengthOf(c.spec, side)
    for (let at = p.dims.w / 2 + 6; at <= len - p.dims.w / 2 - 6; at += 10) {
      const s = turned(p.dims, turnFor[side])
      const probe = {
        x:
          side === "left"
            ? 0
            : side === "right"
              ? c.spec.w - s.w
              : at - p.dims.w / 2,
        z: side === "back" ? 0 : at - p.dims.w / 2,
        y,
        ...s,
      }
      const b = boxOf(probe)
      if (
        c.solids.some((q) =>
          overlaps(
            c.behind(side, q),
            { ...b, x0: b.x0 - 4, x1: b.x1 + 4, z0: b.z0 - 4, z1: b.z1 + 4 },
            1
          )
        )
      )
        continue
      if (
        c.covers(
          side,
          at - p.dims.w / 2 - 4,
          at + p.dims.w / 2 + 4,
          y + p.dims.h
        ) > 0
      )
        continue
      const cost = base + (Math.abs(at - len / 2) / len) * 20
      if (!best || cost < best.cost) best = { side, at, cost }
    }
  }
  return best ? c.hang(p, best.side, best.at, y) : null
}

export function ceiling(c: Composer, picks: Picks) {
  const { w: W, d: D } = c.spec
  for (const p of take(picks, "lamp-ceiling")) {
    const table = c.first("dining-table", "bar")
    const hub = c.first("coffee-table")
    const bed = c.first("bed")
    const flush =
      p.dims.h < 22 || (p.spec.family === "lamp" && p.spec.mount === "ceiling")
    const low = Math.min(p.dims.h, 60)
    const size = { ...p.dims, h: flush ? p.dims.h : low }
    const over = flush ? undefined : (table ?? hub)
    const [cx, cz] = over
      ? centre(over)
      : bed && !flush
        ? [centre(bed)[0], centre(bed)[1] + 30]
        : [W / 2, D / 2]
    const y = flush
      ? WALL - size.h
      : table
        ? clamp(c.topOf(table) + 72, 140, WALL - size.h - 12)
        : clamp(200, 190, WALL - size.h - 10)
    const long = table && Math.max(table.w, table.d)
    const n =
      long && long > 165 && Math.max(size.w, size.d) < 42 && !flush ? 2 : 1
    for (const i of range(n)) {
      const off = n === 1 ? 0 : (i - 0.5) * long! * 0.46
      const wide = table ? table.w >= table.d : true
      const x = cx + (wide ? off : 0) - size.w / 2
      const z = cz + (wide ? 0 : off) - size.d / 2
      const spot = range(65)
        .map((k): [number, number] => {
          const away = Math.ceil(k / 8) * 18
          const a = (k * Math.PI) / 4
          return [
            clamp(x + Math.sin(a) * away, 2, W - size.w - 2),
            clamp(z + Math.cos(a) * away, 2, D - size.d - 2),
          ]
        })
        .find(([sx, sz]) => {
          const b = boxOf({ x: sx, y, z: sz, ...size })
          return !c.solids.some((q) => overlaps(boxOf(q), b, 2))
        })
      if (spot) c.put(p, "ceiling", 0, spot[0], y, spot[1], size)
      else c.missing.push(p.id)
    }
  }
}
