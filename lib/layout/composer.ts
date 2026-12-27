import type { Category, Product, RoomType, Size, Turn } from "../types"
import {
  isEntry,
  lengthOf,
  WALL,
  type Opening,
  type RoomSpec,
  type Side,
} from "./room"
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
  type LightKind,
  type Mount,
  type Placed,
} from "./types"

export interface Zone extends Box {
  owner: string
  friends?: Category[]
  hard?: boolean
}

export interface Slot {
  side: Side
  at: number
  turn: Turn
  x: number
  z: number
  size: Size
  cost: number
}

export const LIGHTS: Partial<Record<Category, LightKind>> = {
  "lamp-floor": "floor",
  "lamp-table": "table",
  "lamp-ceiling": "ceiling",
  "lamp-wall": "wall",
}

export const DRESS = {
  curtain: { side: 28, depth: 12 },
  blind: { side: 3, depth: 7 },
}
export type Dress = keyof typeof DRESS

const STEP = 5
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(lo, hi), Math.max(lo, v))

export const areaOf = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
  Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0))

export interface WallWish {
  sides?: Partial<Record<Side, number>>
  front?: number
  middle?: number
  end?: number
  window?: number
  door?: number
  near?: { to: Placed; gap: number; pull: number }[]
  target?: { side?: Side; at: number; pull: number }
  gap?: number
  lift?: number
  extra?: (slot: Slot) => number
}

export class Composer {
  placed: Placed[] = []
  zones: Zone[] = []
  missing: string[] = []
  private count = new Map<string, number>()

  constructor(
    readonly room: RoomType,
    readonly spec: RoomSpec
  ) {
    for (const o of spec.openings) {
      if (!isEntry(o)) continue
      const reach = o.kind === "door" ? 92 : 80
      this.zones.push({
        ...this.strip(o.side, o.at - o.w / 2 - 4, o.at + o.w / 2 + 4, reach),
        owner: "entry",
        hard: true,
      })
    }
  }

  dress(kind: Dress) {
    for (const o of this.windows())
      this.zones.push({
        ...this.strip(o.side, ...this.dressed(o, kind), DRESS[kind].depth),
        ...(kind === "blind" ? { y0: o.sill - 4 } : {}),
        owner: kind,
        hard: true,
      })
  }

  dressed(o: Opening, kind: Dress): [number, number] {
    const w = o.w + DRESS[kind].side * 2
    const from = clamp(o.at - w / 2, 2, lengthOf(this.spec, o.side) - w - 2)
    return [from, from + w]
  }

  private offWall(side: Side, from: number, to: number, top: number) {
    const b = { ...this.strip(side, from, to, 3), y1: top }
    let gap = 0
    for (const kind of Object.keys(DRESS) as Dress[])
      if (this.zones.some((z) => z.owner === kind && overlaps(z, b)))
        gap = Math.max(gap, DRESS[kind].depth)
    return gap
  }

  seed(placed: Placed[]) {
    for (const p of placed) {
      const n = Number(p.key.split("#").pop()) || 1
      this.count.set(p.productId, Math.max(this.count.get(p.productId) ?? 0, n))
    }
  }

  strip(side: Side, from: number, to: number, depth: number, gap = 0): Box {
    const { w, d } = this.spec
    const y = { y0: 0, y1: WALL }
    if (side === "back") return { x0: from, x1: to, z0: gap, z1: depth, ...y }
    if (side === "front")
      return { x0: from, x1: to, z0: d - depth, z1: d - gap, ...y }
    if (side === "left") return { x0: gap, x1: depth, z0: from, z1: to, ...y }
    return { x0: w - depth, x1: w - gap, z0: from, z1: to, ...y }
  }

  all(cat: Category) {
    return this.placed.filter((p) => categoryOf(p) === cat)
  }

  first(...cats: Category[]) {
    for (const c of cats) {
      const hit = this.placed.find((p) => categoryOf(p) === c)
      if (hit) return hit
    }
    return undefined
  }

  get solids() {
    return this.placed.filter((p) => p.mount !== "rug")
  }

  inside(b: Box) {
    return (
      b.x0 >= -0.5 &&
      b.z0 >= -0.5 &&
      b.x1 <= this.spec.w + 0.5 &&
      b.z1 <= this.spec.d + 0.5
    )
  }

  clear(b: Box, category?: Category, ignore: Placed[] = []) {
    if (!this.inside(b)) return false
    if (
      this.zones.some(
        (z) => z.hard && !z.friends?.includes(category!) && overlaps(z, b, 2)
      )
    )
      return false
    return !this.placed.some(
      (p) => p.mount !== "rug" && !ignore.includes(p) && overlaps(boxOf(p), b)
    )
  }

  draped(b: Box) {
    return this.zones.some((z) => z.owner in DRESS && overlaps(z, b, 3))
  }

  crowd(b: Box, category?: Category) {
    let total = 0
    for (const z of this.zones)
      if (!z.hard && !z.friends?.includes(category!)) total += areaOf(z, b)
    return total
  }

  windows(side?: Side): Opening[] {
    return this.spec.openings.filter(
      (o) => o.kind === "window" && (!side || o.side === side)
    )
  }

  covers(side: Side, from: number, to: number, top: number) {
    const draped = this.zones.some((z) => z.owner === "curtain")
    let hidden = 0
    for (const o of this.spec.openings) {
      if (o.side !== side || top <= o.sill + 4) continue
      const [a, b] =
        draped && o.kind === "window"
          ? this.dressed(o, "curtain")
          : [o.at - o.w / 2, o.at + o.w / 2]
      hidden += Math.max(0, Math.min(to, b) - Math.max(from, a))
    }
    return hidden
  }

  put(
    product: Product,
    mount: Mount,
    turn: Turn,
    x: number,
    y: number,
    z: number,
    size: Size = turned(product.dims, turn)
  ): Placed {
    const n = (this.count.get(product.id) ?? 0) + 1
    this.count.set(product.id, n)
    const light = LIGHTS[product.category]
    const placed: Placed = {
      key: `${product.id}#${n}`,
      productId: product.id,
      mount,
      turn,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      z: Math.round(z * 10) / 10,
      ...size,
      ...(light ? { light } : {}),
    }
    this.placed.push(placed)
    return placed
  }

  remove(p: Placed) {
    this.placed = this.placed.filter((q) => q !== p)
    this.zones = this.zones.filter((z) => z.owner !== p.key)
  }

  reserve(p: Placed, front: number, sides = 0, friends: Category[] = []) {
    const [fx, fz] = FACING[p.turn]
    const b = boxOf(p)
    const zone: Box = {
      ...b,
      y0: 0,
      y1: 200,
      x0: b.x0 - (fx < 0 ? front : fx === 0 ? sides : 0),
      x1: b.x1 + (fx > 0 ? front : fx === 0 ? sides : 0),
      z0: b.z0 - (fz < 0 ? front : fz === 0 ? sides : 0),
      z1: b.z1 + (fz > 0 ? front : fz === 0 ? sides : 0),
    }
    this.zones.push({ ...zone, owner: p.key, friends })
  }

  slots(product: Product, wish: WallWish): Slot[] {
    const { dims, category } = product
    const out: Slot[] = []
    const lift = wish.lift ?? 0
    const top = lift + dims.h
    const sides: Partial<Record<Side, number>> = wish.sides ?? {
      back: 0,
      left: 4,
    }
    for (const [side, base] of Object.entries(sides) as [Side, number][]) {
      const turn = turnFor[side]
      const size = turned(dims, turn)
      const along = dims.w
      const len = lengthOf(this.spec, side)
      if (along > len + 0.5) continue
      const stops = new Set<number>()
      for (let t = 0; t <= len - along + 0.01; t += STEP) stops.add(t)
      stops.add(len - along)
      stops.add((len - along) / 2)
      for (const o of this.windows(side)) stops.add(o.at - along / 2)
      for (const n of wish.near ?? []) {
        const b = boxOf(n.to)
        const [lo, hi] =
          side === "back" || side === "front" ? [b.x0, b.x1] : [b.z0, b.z1]
        stops.add(hi + n.gap)
        stops.add(lo - n.gap - along)
      }
      for (const at of stops) {
        if (at < -0.01 || at > len - along + 0.01) continue
        const off = this.offWall(side, at, at + along, top)
        if (lift && off) continue
        const gap = Math.max(wish.gap ?? 1, off)
        const [x, z] =
          side === "back"
            ? [at, gap]
            : side === "front"
              ? [at, this.spec.d - gap - size.d]
              : side === "left"
                ? [gap, at]
                : [this.spec.w - gap - size.w, at]
        const box = boxOf({ x, y: lift, z, ...size })
        if (!this.clear(box, category)) continue
        const slot: Slot = { side, at, turn, x, z, size, cost: base }
        const mid = Math.abs(at + along / 2 - len / 2)
        slot.cost += (wish.middle ?? 0) * (mid / len) * 100
        slot.cost +=
          (wish.end ?? 0) * (Math.min(at, len - along - at) / len) * 100
        slot.cost += this.covers(side, at, at + along, top) * 0.9
        for (const o of this.windows(side))
          slot.cost +=
            (wish.window ?? 0) * (Math.abs(at + along / 2 - o.at) / len) * 100
        for (const o of this.spec.openings)
          if (isEntry(o)) {
            const [ex, ez] = this.entryPoint(o)
            const away = Math.hypot(x + size.w / 2 - ex, z + size.d / 2 - ez)
            slot.cost += (wish.door ?? 0) * (1 - Math.min(1, away / 500)) * 60
          }
        for (const n of wish.near ?? []) {
          const b = boxOf(n.to)
          const dx = Math.max(0, b.x0 - box.x1, box.x0 - b.x1)
          const dz = Math.max(0, b.z0 - box.z1, box.z0 - b.z1)
          slot.cost += Math.abs(Math.hypot(dx, dz) - n.gap) * n.pull * 0.3
        }
        if (wish.target && (!wish.target.side || wish.target.side === side))
          slot.cost +=
            Math.abs(at + along / 2 - wish.target.at) * wish.target.pull * 0.2
        else if (wish.target) slot.cost += 40
        slot.cost += this.crowd(box, category) * 0.006
        if (wish.front) {
          const [fx, fz] = FACING[turn]
          const ahead: Box = {
            y0: 0,
            y1: 120,
            x0: fx > 0 ? box.x1 : fx < 0 ? box.x0 - wish.front : box.x0 + 2,
            x1: fx > 0 ? box.x1 + wish.front : fx < 0 ? box.x0 : box.x1 - 2,
            z0: fz > 0 ? box.z1 : fz < 0 ? box.z0 - wish.front : box.z0 + 2,
            z1: fz > 0 ? box.z1 + wish.front : fz < 0 ? box.z0 : box.z1 - 2,
          }
          for (const p of this.solids)
            if (p.y < 100) slot.cost += areaOf(ahead, boxOf(p)) * 0.012
          const over =
            Math.max(0, -ahead.x0, ahead.x1 - this.spec.w) +
            Math.max(0, -ahead.z0, ahead.z1 - this.spec.d)
          slot.cost += over * 0.9
        }
        slot.cost += wish.extra?.(slot) ?? 0
        out.push(slot)
      }
    }
    return out.sort((a, b) => a.cost - b.cost)
  }

  onWall(product: Product, wish: WallWish = {}): Placed | null {
    const [best] = this.slots(product, wish)
    if (!best) return null
    const p = this.put(
      product,
      "floor",
      best.turn,
      best.x,
      wish.lift ?? 0,
      best.z,
      best.size
    )
    if (wish.front) this.reserve(p, wish.front)
    return p
  }

  entryPoint(o: Opening): [number, number] {
    return o.side === "back"
      ? [o.at, 0]
      : o.side === "front"
        ? [o.at, this.spec.d]
        : o.side === "left"
          ? [0, o.at]
          : [this.spec.w, o.at]
  }

  at(
    product: Product,
    turn: Turn,
    cx: number,
    cz: number,
    o: { slide?: number; ignore?: Placed[]; margin?: number } = {}
  ): Placed | null {
    const size = turned(product.dims, turn)
    const tries: [number, number][] = [[0, 0]]
    for (let r = STEP; r <= (o.slide ?? 0); r += STEP)
      for (const [dx, dz] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
        [r, r],
        [-r, r],
        [r, -r],
        [-r, -r],
      ])
        tries.push([dx, dz])
    const m = o.margin ?? 0
    for (const [dx, dz] of tries) {
      const x = cx + dx - size.w / 2
      const z = cz + dz - size.d / 2
      const b = boxOf({ x, y: 0, z, ...size })
      const wide = {
        ...b,
        x0: b.x0 - m,
        x1: b.x1 + m,
        z0: b.z0 - m,
        z1: b.z1 + m,
      }
      if (
        this.inside(b) &&
        this.clear(m ? this.trim(wide) : b, product.category, o.ignore)
      )
        return this.put(product, "floor", turn, x, 0, z, size)
    }
    return null
  }

  trim(b: Box): Box {
    return {
      ...b,
      x0: Math.max(0, b.x0),
      z0: Math.max(0, b.z0),
      x1: Math.min(this.spec.w, b.x1),
      z1: Math.min(this.spec.d, b.z1),
    }
  }

  search(
    product: Product,
    turns: Turn[],
    target: readonly [number, number],
    margin = 0,
    ignore: Placed[] = []
  ): Placed | null {
    let best: {
      turn: Turn
      x: number
      z: number
      size: Size
      cost: number
    } | null = null
    for (const [i, turn] of turns.entries()) {
      const size = turned(product.dims, turn)
      for (let x = 0; x <= this.spec.w - size.w + 0.01; x += STEP * 2)
        for (let z = 0; z <= this.spec.d - size.d + 0.01; z += STEP * 2) {
          const away =
            Math.hypot(x + size.w / 2 - target[0], z + size.d / 2 - target[1]) +
            i * 12
          if (best && away >= best.cost) continue
          const b = boxOf({ x, y: 0, z, ...size })
          const wide = this.trim({
            ...b,
            x0: b.x0 - margin,
            x1: b.x1 + margin,
            z0: b.z0 - margin,
            z1: b.z1 + margin,
          })
          if (!this.clear(wide, product.category, ignore)) continue
          const cost = away + this.crowd(b, product.category) * 0.008
          if (!best || cost < best.cost) best = { turn, x, z, size, cost }
        }
    }
    return best
      ? this.put(product, "floor", best.turn, best.x, 0, best.z, best.size)
      : null
  }

  corner(
    product: Product,
    near?: Placed,
    friends: Category[] = []
  ): Placed | null {
    const { w, d } = this.spec
    const options: { turn: Turn; x: number; z: number; cost: number }[] = []
    for (const [turn, cx, cz, base] of [
      [0, 0, 0, 0],
      [0, w, 0, 4],
      [1, 0, d, 8],
      [2, w, d, 26],
    ] as [Turn, number, number, number][]) {
      const size = turned(product.dims, turn)
      const gap = 6
      for (let k = 0; k <= 40; k++) {
        const along = k * STEP
        for (const [ax, az] of [
          [along, 0],
          [0, along],
        ]) {
          const x = cx ? w - gap - size.w - ax : gap + ax
          const z = cz ? d - gap - size.d - az : gap + az
          if (x < 0 || z < 0 || x + size.w > w || z + size.d > d) continue
          const b = boxOf({ x, y: 0, z, ...size })
          if (!this.clear(b, product.category)) continue
          let cost = base + along * 0.5
          cost += this.crowd(b, product.category) * 0.02
          if (z < 30) cost += this.covers("back", x, x + size.w, size.h) * 0.4
          if (x < 30) cost += this.covers("left", z, z + size.d, size.h) * 0.4
          if (near) {
            const [nx, nz] = centre(near)
            cost += Math.hypot(x + size.w / 2 - nx, z + size.d / 2 - nz) * 0.25
          }
          options.push({ turn, x, z, cost })
        }
      }
    }
    options.sort((a, b) => a.cost - b.cost)
    const [best] = options
    if (!best) return null
    const p = this.put(product, "floor", best.turn, best.x, 0, best.z)
    if (friends.length) this.reserve(p, 30, 0, friends)
    return p
  }

  behind(side: Side, p: Placed): Box {
    const b = boxOf(p)
    const near = 55
    if (side === "back" && b.z0 < near) return { ...b, z0: 0 }
    if (side === "left" && b.x0 < near) return { ...b, x0: 0 }
    if (side === "front" && b.z1 > this.spec.d - near)
      return { ...b, z1: this.spec.d }
    if (side === "right" && b.x1 > this.spec.w - near)
      return { ...b, x1: this.spec.w }
    return b
  }

  hang(
    product: Product,
    side: Side,
    at: number,
    y: number,
    size: Size = product.dims,
    check = true
  ): Placed | null {
    const turn = turnFor[side]
    const s = turned(size, turn)
    const len = lengthOf(this.spec, side)
    const t = clamp(at - size.w / 2, 2, len - size.w - 2)
    if (size.w > len) return null
    const x = side === "left" ? 0 : side === "right" ? this.spec.w - s.w : t
    const z = side === "back" ? 0 : side === "front" ? this.spec.d - s.d : t
    const b = boxOf({ x, y, z, ...s })
    if (check) {
      if (this.solids.some((p) => overlaps(this.behind(side, p), b, 1)))
        return null
      if (
        y < 200 &&
        this.zones.some((z) => z.owner === "entry" && overlaps(z, b, 2))
      )
        return null
      if (this.covers(side, t, t + size.w, y + size.h) > 3 && y < 238) {
        const hit = this.spec.openings.some(
          (o) =>
            o.side === side &&
            t < o.at + o.w / 2 - 2 &&
            t + size.w > o.at - o.w / 2 + 2 &&
            y < o.sill + o.h - 1 &&
            y + size.h > o.sill + 1
        )
        if (hit) return null
      }
    }
    return this.put(product, "wall", turn, x, y, z, s)
  }

  sideOf(p: Placed): Side | null {
    if (p.turn === 0 && p.z < 25) return "back"
    if (p.turn === 1 && p.x < 25) return "left"
    if (p.turn === 2 && p.z + p.d > this.spec.d - 25) return "front"
    if (p.turn === 3 && p.x + p.w > this.spec.w - 25) return "right"
    return null
  }

  span(p: Placed, side: Side) {
    return side === "back" || side === "front"
      ? ([p.x, p.x + p.w] as const)
      : ([p.z, p.z + p.d] as const)
  }

  topOf(p: Placed) {
    const product = productOf(p)
    return product?.top?.y ?? p.h
  }
}
