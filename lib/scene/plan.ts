import type { Placed } from "../layout"
import { PRODUCTS } from "../catalog"
import { placed as solidAt } from "../model/mesh"
import type { Finish } from "../types"
import { modelOf, sizeOfPlaced } from "./pieces"
import { mix } from "./shell"
import type { Point } from "./view"

const cache = new Map<string, string>()

function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o: Point, a: Point, b: Point) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const q of list) {
      while (
        out.length > 1 &&
        turn(out[out.length - 2], out[out.length - 1], q) <= 0
      )
        out.pop()
      out.push(q)
    }
    return out.slice(0, -1)
  }
  return [...half(p), ...half([...p].reverse())]
}

const area = (p: Point[]) =>
  Math.abs(
    p.reduce((s, [x, y], i) => {
      const [a, b] = p[(i + 1) % p.length]
      return s + x * b - a * y
    }, 0) / 2
  )

export function planOf(p: Placed, finish?: Finish): string {
  const product = PRODUCTS.get(p.productId)
  if (!product) return ""
  const size = sizeOfPlaced(p)
  const tint = finish?.tints?.[p.productId]
  const key = `${p.productId}|${size.w}|${size.d}|${size.h}|${tint ?? ""}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const model = modelOf(product, size, tint)
  const shapes = model.parts
    .flatMap((part) => {
      const { v } = solidAt(part, "draw")
      const top = Math.max(...v.map((q) => q[1]))
      const points = hull(v.map((q): Point => [q[0], q[2]]))
      if (part.geo.t === "foliage" || part.geo.t === "leaves")
        return v.length ? [{ top, points, mat: part.mat, soft: true }] : []
      return area(points) > 9
        ? [{ top, points, mat: part.mat, soft: false }]
        : []
    })
    .sort((a, b) => a.top - b.top)
    .slice(-60)
  const out = shapes
    .map(({ points, mat, top, soft }) => {
      const base = model.mats[mat]?.c ?? "#dddddd"
      const fill = mix(base, "#15110d", 0.2 * (1 - top / Math.max(1, size.h)))
      const d = points
        .map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`)
        .join("L")
      return `<path d="M${d}Z" fill="${fill}"${soft ? ' fill-opacity=".85"' : ""}/>`
    })
    .join("")
  if (cache.size > 600) cache.delete(cache.keys().next().value!)
  cache.set(key, out)
  return out
}
