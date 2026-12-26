import {
  boxOf,
  type Box,
  type Composition,
  type Opening,
  type Placed,
  type Side,
} from "../layout"
import type { Turn } from "../types"

export const PX = 0.5
export const R2 = Math.SQRT1_2
export const COS30 = Math.cos(Math.PI / 6)

const PHOTO = /^https:\/\/www\.ikea\.com\//

export const photoUrl = (url: string, size: "s3" | "s4" | "s5" = "s5") =>
  PHOTO.test(url) ? url.replace(/_s5\.jpg$/, `_${size}.jpg`) : url

export type Point = [number, number]
export type Quarter = 0 | 1 | 2 | 3

export const iso = (x: number, y: number, z: number): Point => [
  R2 * (x - z) * PX,
  (0.5 * R2 * (x + z) - COS30 * y) * PX,
]

export function unproject(sx: number, sy: number, y = 0): Point {
  const a = sx / (R2 * PX)
  const b = (sy + COS30 * y * PX) / (0.5 * R2 * PX)
  return [(a + b) / 2, (b - a) / 2]
}

export const fmt = (v: number) => (Math.round(v * 10) / 10).toString()
export const pts = (list: Point[]) =>
  list.map(([a, b]) => `${fmt(a)},${fmt(b)}`).join(" ")

const NEXT: Record<Side, Side> = {
  back: "left",
  left: "front",
  front: "right",
  right: "back",
}

function quarter(c: Composition): Composition {
  const { w: W, d: D } = c.spec
  const openings = c.spec.openings.map((o): Opening => ({
    ...o,
    side: NEXT[o.side],
    at: o.side === "back" || o.side === "front" ? W - o.at : o.at,
  }))
  return {
    ...c,
    spec: { ...c.spec, w: D, d: W, openings },
    placed: c.placed.map((p) => ({
      ...p,
      x: p.z,
      z: W - p.x - p.w,
      w: p.d,
      d: p.w,
      turn: ((p.turn + 1) % 4) as Turn,
    })),
  }
}

export function viewFrom(c: Composition, q: Quarter): Composition {
  let out = c
  for (let i = 0; i < q; i++) out = quarter(out)
  return out
}

export function bestQuarter(c: Composition): Quarter {
  const score = (q: Quarter) =>
    viewFrom(c, q).placed.reduce((s, p) => {
      const mass = Math.min(4, (Math.max(p.w, p.d) * p.h) / 9000)
      if (p.mount === "rug" || p.mount === "ceiling") return s
      const front = p.turn === 0 || p.turn === 1 ? 1 : -0.7
      const tall = p.h > 110 && front < 0 ? -1.4 : 0
      return s + mass * (front + tall)
    }, 0)
  let best: Quarter = 0
  let top = score(0) + 1.2
  for (const q of [1, 2, 3] as Quarter[]) {
    const v = score(q)
    if (v > top) {
      top = v
      best = q
    }
  }
  return best
}

export function unturn(
  spec: { w: number; d: number },
  q: Quarter,
  [x, z]: Point
): Point {
  let [a, b] = [x, z]
  let [w, d] = q % 2 ? [spec.d, spec.w] : [spec.w, spec.d]
  for (let i = 0; i < q; i++) {
    const width = d
    ;[a, b] = [width - b, a]
    ;[w, d] = [d, w]
  }
  return [a, b]
}

const screen = (b: Box) => ({
  x0: R2 * (b.x0 - b.z1),
  x1: R2 * (b.x1 - b.z0),
  y0: 0.5 * R2 * (b.x0 + b.z0) - COS30 * b.y1,
  y1: 0.5 * R2 * (b.x1 + b.z1) - COS30 * b.y0,
})

export function depthSort<T extends Placed>(items: T[]): T[] {
  const n = items.length
  const eps = 0.8
  const boxes = items.map(boxOf)
  const screens = boxes.map(screen)
  const key = (i: number) =>
    boxes[i].x0 +
    boxes[i].x1 +
    boxes[i].z0 +
    boxes[i].z1 +
    (boxes[i].y0 + boxes[i].y1) * 0.6
  const waits = new Array<number>(n).fill(0)
  const out: number[][] = items.map(() => [])
  const edge = (a: number, b: number) => {
    out[a].push(b)
    waits[b]++
  }
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const [si, sj] = [screens[i], screens[j]]
      if (si.x1 <= sj.x0 || sj.x1 <= si.x0 || si.y1 <= sj.y0 || sj.y1 <= si.y0)
        continue
      const [a, b] = [boxes[i], boxes[j]]
      const first =
        a.x1 <= b.x0 + eps || a.z1 <= b.z0 + eps || a.y1 <= b.y0 + eps
      const second =
        b.x1 <= a.x0 + eps || b.z1 <= a.z0 + eps || b.y1 <= a.y0 + eps
      if (first && !second) edge(i, j)
      else if (second && !first) edge(j, i)
      else if (key(i) <= key(j)) edge(i, j)
      else edge(j, i)
    }
  const done = new Array<boolean>(n).fill(false)
  const sorted: T[] = []
  while (sorted.length < n) {
    let pick = -1
    for (let i = 0; i < n; i++)
      if (!done[i] && !waits[i] && (pick < 0 || key(i) < key(pick))) pick = i
    if (pick < 0)
      for (let i = 0; i < n; i++)
        if (
          !done[i] &&
          (pick < 0 ||
            waits[i] < waits[pick] ||
            (waits[i] === waits[pick] && key(i) < key(pick)))
        )
          pick = i
    done[pick] = true
    sorted.push(items[pick])
    for (const j of out[pick]) waits[j]--
  }
  return sorted
}
