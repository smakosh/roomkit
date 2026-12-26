import { existsSync, writeFileSync } from "node:fs"
import sharp from "sharp"

import type { LampSpec } from "../../lib/model/lamp"
import { read, shaped, type Entry, type Item, type Page } from "./specs"

type Point = [r: number, y: number]
interface Span {
  a: number
  z: number
  n: number
}

const IMG = ".cache/ikea/img"
const SPECS = "data/ikea/specs.json"
const ROUND = new Set([
  "drum",
  "cone",
  "dome",
  "bell",
  "globe",
  "cylinder",
  "bowl",
  "disc",
  "paper",
])

export async function spansOf(file: string, level: number) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .blur(0.8)
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: W, height: H, channels: C } = info
  const px = (x: number, y: number) => {
    const i = (y * W + x) * C
    return [data[i], data[i + 1], data[i + 2]]
  }
  const corners = [px(3, 3), px(W - 4, 3), px(3, H - 4), px(W - 4, H - 4)]
  const bg = [0, 1, 2].map(
    (k) => corners.map((c) => c[k]).sort((a, b) => a - b)[2]
  )
  const solid = (x: number, y: number) =>
    Math.max(...px(x, y).map((v, k) => Math.abs(v - bg[k]))) > level
  const rows: (Span | null)[] = []
  for (let y = 0; y < H; y++) {
    let a = 0
    while (a < W - 2 && !(solid(a, y) && solid(a + 1, y) && solid(a + 2, y)))
      a++
    let z = W - 1
    while (z > a + 2 && !(solid(z, y) && solid(z - 1, y) && solid(z - 2, y)))
      z--
    let n = 0
    for (let x = a; x <= z; x++) if (solid(x, y)) n++
    rows.push(z - a > 2 ? { a, z, n } : null)
  }
  return rows
}

const wide = (s: Span | null) => (s ? s.z - s.a + 1 : 0)

function thin(pts: Point[], slack: number): Point[] {
  if (pts.length < 3) return pts
  const [a, b] = [pts[0], pts[pts.length - 1]]
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6
  let far = 0
  let at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]
    const d =
      Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) /
      l
    if (d > far) [far, at] = [d, i]
  }
  if (far <= slack) return [a, b]
  return [
    ...thin(pts.slice(0, at + 1), slack).slice(0, -1),
    ...thin(pts.slice(at), slack),
  ]
}

const flat = (list: number[], from: number, to: number) =>
  list.slice(from, to).reduce((a, b) => a + b, 0) / Math.max(1, to - from)

export function trace(rows: (Span | null)[], hangs: boolean) {
  const width = rows.map(wide)
  const best = Math.max(...width)
  if (best < 60) return null
  const at = width.indexOf(best)
  const neck = best * (hangs ? 0.15 : 0.42)
  let top = at
  while (top > 0 && width[top - 1] > neck) top--
  let low = at
  while (low < width.length - 1 && width[low + 1] > neck) low++
  if (top < 2 && !hangs) return null
  const body = rows.slice(top, low + 1) as Span[]
  if (body.length < 12) return null
  const mids = body.map((s) => (s.a + s.z) / 2)
  const mid = mids.slice().sort((a, b) => a - b)[Math.floor(mids.length / 2)]
  const skew =
    Math.max(
      ...mids.map((m, i) =>
        wide(body[i]) > best * 0.3 ? Math.abs(m - mid) : 0
      )
    ) / best
  if (skew > 0.05) return null
  const dense =
    body.reduce((t, s) => t + s.n, 0) / body.reduce((t, s) => t + wide(s), 0)
  if (dense < 0.6) return null
  const r = body.map((s) => wide(s) / best)
  const n = r.length
  const rim = (list: number[]) => {
    const near = list.slice(0, Math.max(4, Math.round(best * 0.2)))
    const peak = Math.max(...near)
    const k = near.findIndex((v) => v >= peak * 0.97)
    const start = near[0]
    return k > 0 && k < best * 0.13 && start < peak * 0.82 ? k : 0
  }
  const down = rim(r.slice().reverse())
  const up = hangs ? 0 : rim(r)
  const cut = r.slice(up, n - down)
  const h = cut.length + (down + up) * 0.5
  const pts: Point[] = []
  if (down) pts.push([cut[cut.length - 1], 0])
  for (let i = cut.length - 1; i >= 0; i--)
    pts.push([
      flat(cut, Math.max(0, i - 1), Math.min(cut.length, i + 2)),
      (cut.length - 1 - i + down * 0.5) / best,
    ])
  if (up) pts.push([cut[0], h / best])
  const tidy = thin(pts, 0.008)
  const tall = tidy[tidy.length - 1][1]
  return {
    outline: tidy.map(([x, y]): Point => [
      Math.round(Math.min(1, x) * 1000) / 1000,
      Math.round((y / tall) * 1000) / 1000,
    ]),
    ratio: tall,
    skew,
    top,
    low,
    mid,
    best,
  }
}

export function fits(entry: Entry): entry is Entry & LampSpec {
  if (entry.family !== "lamp") return false
  if ((entry.count ?? 1) !== 1 || !ROUND.has(entry.shade.type)) return false
  if (entry.stem.type === "arc" || entry.stem.type === "arm") return false
  return entry.mount !== "wall" && entry.mount !== "clamp"
}

if (process.argv[1]?.endsWith("outline.ts")) {
  const selected = read<Item[]>("data/ikea/selected.json")
  const pages = new Map(
    read<Page[]>("data/ikea/pages.json").map((p) => [p.id, p])
  )
  const specs = read<Record<string, Entry>>(SPECS)
  const only = process.env.IDS?.split(",")
  let done = 0
  const skipped: string[] = []
  for (const p of selected) {
    const entry = specs[p.id]
    const file = `${IMG}/${p.id}.jpg`
    if (!entry || !fits(entry) || !existsSync(file)) continue
    if (only && !only.includes(p.id)) continue
    const hangs = entry.mount === "pendant" || entry.mount === "ceiling"
    const found = trace(await spansOf(file, 7), hangs)
    if (!found || found.outline.length > 26) {
      skipped.push(`${p.id} ${p.name}`)
      delete entry.shade.outline
      continue
    }
    const { dims } = shaped(p, pages.get(p.id), entry)
    const w = hangs ? Math.max(dims.w, dims.d) : entry.shade.width
    const real = dims.h / w
    if (
      w < 15 ||
      (entry.mount === "ceiling" &&
        (real < 0.5 || Math.abs(found.ratio - real) > real * 0.25))
    ) {
      skipped.push(`${p.id} ${p.name}`)
      delete entry.shade.outline
      continue
    }
    entry.shade.outline = found.outline
    entry.shade.width = w
    entry.shade.height = Math.round(w * found.ratio * 10) / 10
    if (entry.mount === "pendant")
      entry.size = { ...(entry.size ?? {}), h: entry.shade.height }
    done++
  }
  writeFileSync(SPECS, JSON.stringify(specs))
  console.log(`${done} shades traced, ${skipped.length} skipped`)
  console.log(skipped.join("\n"))
}
