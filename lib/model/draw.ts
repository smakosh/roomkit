import { luminance } from "./kit"
import { dot, faceNormal, norm, placed, type Face } from "./mesh"
import type { Geo, Kind, Model, V3 } from "./types"

export const UNIT_CM = 200
const PX = 100 / UNIT_CM
const R2 = Math.SQRT1_2
const COS30 = Math.cos(Math.PI / 6)
const VIEW = norm([COS30 * R2, 0.5, COS30 * R2])
const LIGHT = norm([0.42, 1, 0.78])
const TOP = LIGHT[1]

export const TURNS = { z: 0, x: 90, nz: 180, nx: 270 } as const
export type Turn = keyof typeof TURNS

const CLOSED: Geo["t"][] = ["box", "cyl", "tube", "prism", "pad", "wrap"]

const OPACITY: Partial<Record<Kind, number>> = { glass: 0.38, frosted: 0.72 }

type Spot = [x: number, y: number, depth: number]

interface Rim {
  a: Spot
  b: Spot
  pale: boolean
}

interface Poly {
  pts: [number, number, number][]
  tri: [number, number, number][]
  mat: string
  shade: number
  smooth: boolean
  quiet: boolean
  depth: number
}

const hex = (n: number) =>
  Math.round(Math.min(255, Math.max(0, n)))
    .toString(16)
    .padStart(2, "0")

export function mixBlack(color: string, k: number) {
  const c = color.slice(1)
  return `#${[0, 2, 4].map((i) => hex(parseInt(c.slice(i, i + 2), 16) * k)).join("")}`
}

const fan = (n: number): [number, number, number][] =>
  Array.from({ length: n - 2 }, (_, k) => [0, k + 1, k + 2])

function polygons(model: Model, turn: number) {
  const a = (turn * Math.PI) / 180
  const [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
  const [w, d] = model.size
  const [fw, fd] = turn % 180 ? [d, w] : [w, d]
  const out: Poly[] = []
  const rims: Rim[] = []
  for (const part of model.parts) {
    const mat = model.mats[part.mat]
    const lum = mat ? luminance(mat.c) : 0.8
    const deep = 1 + Math.max(0, 0.8 - lum) * 1.1
    const inked =
      part.geo.t !== "leaves" && part.geo.t !== "foliage" && mat?.k !== "bulb"
    const solid = placed(part, "draw")
    const open = !CLOSED.includes(part.geo.t)
    const v = solid.v.map(([x, y, z]): V3 => [
      x * c + z * s + fw / 2,
      y,
      -x * s + z * c + fd / 2,
    ])
    const p = v.map(([x, y, z]): [number, number, number] => [
      R2 * (x - z) * PX,
      (0.5 * R2 * (x + z) - COS30 * y) * PX,
      COS30 * R2 * (x + z) + 0.5 * y,
    ])
    const spots = new Map<string, number>()
    const spot = v.map((q) => {
      const k = q.map((n) => Math.round(n * 12)).join()
      if (!spots.has(k)) spots.set(k, spots.size)
      return spots.get(k)!
    })
    const edges = new Map<number, [a: number, b: number, sides: number]>()
    for (const f of solid.f as Face[]) {
      let n = faceNormal(v as [number, number, number][], f.i)
      const facing = dot(n, VIEW)
      if (inked)
        f.i.forEach((a, k) => {
          const b = f.i[(k + 1) % f.i.length]
          const [p0, p1] = [spot[a], spot[b]]
          if (p0 === p1) return
          const id = Math.min(p0, p1) * 65536 + Math.max(p0, p1)
          const e = edges.get(id) ?? [a, b, 0]
          e[2] |= facing < 0.002 ? 1 : 2
          edges.set(id, e)
        })
      if (facing < 0.002) {
        if (!open || facing > -0.002) continue
        n = [-n[0], -n[1], -n[2]]
      }
      const light = Math.max(0, dot(n, LIGHT)) / TOP
      const at = new Map(f.i.map((i, k) => [i, k]))
      const pts = f.i.map((i) => p[i])
      out.push({
        pts,
        tri: f.tri
          ? f.tri.map(
              (t) => t.map((i) => at.get(i)!) as [number, number, number]
            )
          : fan(f.i.length),
        mat: part.mat,
        shade: (0.58 + 0.42 * Math.min(1, light)) ** deep,
        smooth: f.smooth,
        quiet: f.smooth || Boolean(f.quiet),
        depth: pts.reduce((t, q) => t + q[2], 0) / pts.length,
      })
    }
    for (const [a, b, sides] of edges.values())
      if (sides === 3) rims.push({ a: p[a], b: p[b], pale: lum < 0.24 })
  }
  return { polys: out, rims }
}

interface Box {
  x: number
  y: number
  w: number
  h: number
}

const EDGE = 1e-5
let depthPool = new Float32Array(0)
let idPool = new Int32Array(0)

function raster(
  polys: Poly[],
  use: ArrayLike<number>,
  box: Box,
  res: number,
  layers: number
) {
  const W = Math.ceil(box.w * res) + 2
  const H = Math.ceil(box.h * res) + 2
  const size = W * H
  const need = size * layers
  if (depthPool.length < need) {
    depthPool = new Float32Array(need)
    idPool = new Int32Array(need)
  }
  const depth = depthPool.fill(-1e9, 0, need)
  const ids = idPool.fill(-1, 0, need)
  for (let u = 0; u < use.length; u++) {
    const id = use[u]
    const poly = polys[id]
    const px = poly.pts.map((q) => (q[0] - box.x) * res + 1)
    const py = poly.pts.map((q) => (q[1] - box.y) * res + 1)
    for (const [i, j, k] of poly.tri) {
      const [x0, x1, x2] = [px[i], px[j], px[k]]
      const [y0, y1, y2] = [py[i], py[j], py[k]]
      const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
      if (Math.abs(area) < 1e-6) continue
      const [z0, z1, z2] = [poly.pts[i][2], poly.pts[j][2], poly.pts[k][2]]
      const top = Math.max(0, Math.floor(Math.min(y0, y1, y2)))
      const low = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)))
      const left = Math.max(0, Math.floor(Math.min(x0, x1, x2)))
      const right = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)))
      const da = (y1 - y2) / area
      const db = (y2 - y0) / area
      const dc = -da - db
      const cx = left + 0.5
      for (let y = top; y <= low; y++) {
        const cy = y + 0.5
        const a0 = ((x1 - cx) * (y2 - cy) - (x2 - cx) * (y1 - cy)) / area
        const b0 = ((x2 - cx) * (y0 - cy) - (x0 - cx) * (y2 - cy)) / area
        const c0 = 1 - a0 - b0
        let from = 0
        let to = right - left
        if (da > 0) from = Math.max(from, Math.ceil((-EDGE - a0) / da))
        else if (da < 0) to = Math.min(to, Math.floor((-EDGE - a0) / da))
        else if (a0 < -EDGE) continue
        if (db > 0) from = Math.max(from, Math.ceil((-EDGE - b0) / db))
        else if (db < 0) to = Math.min(to, Math.floor((-EDGE - b0) / db))
        else if (b0 < -EDGE) continue
        if (dc > 0) from = Math.max(from, Math.ceil((-EDGE - c0) / dc))
        else if (dc < 0) to = Math.min(to, Math.floor((-EDGE - c0) / dc))
        else if (c0 < -EDGE) continue
        const row = (y * W + left) * layers
        for (let s = from; s <= to; s++) {
          const a = a0 + s * da
          const b = b0 + s * db
          const z = a * z0 + b * z1 + (1 - a - b) * z2
          const at = row + s * layers
          let slot = 0
          while (slot < layers && depth[at + slot] >= z) slot++
          if (slot >= layers) continue
          for (let q = layers - 1; q > slot; q--) {
            depth[at + q] = depth[at + q - 1]
            ids[at + q] = ids[at + q - 1]
          }
          depth[at + slot] = z
          ids[at + slot] = id
        }
      }
    }
  }
  return { depth, ids, size, W, H }
}

function visibleRims(
  rims: Rim[],
  top: ReturnType<typeof raster>,
  solid: (id: number) => boolean,
  box: Box,
  res: number,
  layers: number
) {
  const { W, H } = top
  const front = new Float32Array(top.size).fill(-1e9)
  for (let p = 0; p < top.size; p++)
    for (let l = 0; l < layers; l++) {
      const id = top.ids[p * layers + l]
      if (id < 0) break
      if (!solid(id)) continue
      front[p] = top.depth[p * layers + l]
      break
    }
  const seen = (x: number, y: number, z: number) => {
    const [cx, cy] = [
      Math.floor((x - box.x) * res + 1),
      Math.floor((y - box.y) * res + 1),
    ]
    for (let j = cy - 1; j <= cy + 1; j++)
      for (let i = cx - 1; i <= cx + 1; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) return true
        if (front[j * W + i] <= z + 0.5) return true
      }
    return false
  }
  const out: Rim[] = []
  for (const r of rims) {
    const [dx, dy, dz] = [0, 1, 2].map((k) => r.b[k] - r.a[k])
    const n = Math.max(1, Math.ceil((Math.hypot(dx, dy) * res) / 2))
    const at = (t: number): Spot => [
      r.a[0] + dx * t,
      r.a[1] + dy * t,
      r.a[2] + dz * t,
    ]
    let from = -1
    for (let i = 0; i <= n; i++) {
      const on = i < n && seen(...at((i + 0.5) / n))
      if (on && from < 0) from = i
      if (!on && from >= 0) {
        out.push({ a: at(from / n), b: at(i / n), pale: r.pale })
        from = -1
      }
    }
  }
  return out
}

function order(
  polys: Poly[],
  rims: Rim[],
  clear: (p: Poly) => boolean,
  box: Box,
  px: number
) {
  const res = Math.min(9, px / Math.max(box.w, box.h))
  const all = polys.map((_, i) => i)
  const first = raster(polys, all, box, res, 5)
  const solid = polys.map((p) => !clear(p))
  const seen = new Set<number>()
  let last = -1
  for (let p = 0; p < first.size; p++)
    for (let l = 0; l < 5; l++) {
      const id = first.ids[p * 5 + l]
      if (id < 0) break
      if (id !== last) seen.add(id)
      last = id
      if (solid[id]) break
    }
  const visible = [...seen]
  const second = raster(polys, visible, box, res, 6)
  const edges = new Map<number, number>()
  const key = (a: number, b: number) => a * 65536 + b
  const runs = Array.from({ length: 5 }, () => ({ k: -1, n: 0 }))
  const flush = (run: { k: number; n: number }) =>
    run.n && edges.set(run.k, (edges.get(run.k) ?? 0) + run.n)
  for (let p = 0; p < second.size; p++)
    for (let l = 0; l < 5; l++) {
      const up = second.ids[p * 6 + l]
      const down = second.ids[p * 6 + l + 1]
      if (down < 0) break
      if (up === down) continue
      if (second.depth[p * 6 + l] - second.depth[p * 6 + l + 1] < 0.02) continue
      const k = key(down, up)
      const run = runs[l]
      if (run.k !== k) {
        flush(run)
        run.k = k
        run.n = 0
      }
      run.n++
    }
  runs.forEach(flush)
  const out = new Map<number, number[]>(visible.map((i) => [i, []]))
  const waits = new Map<number, number>(visible.map((i) => [i, 0]))
  for (const [k, n] of edges) {
    const a = Math.floor(k / 65536)
    const b = k % 65536
    const back = edges.get(key(b, a)) ?? 0
    if (back > n || (back === n && a > b)) continue
    out.get(a)!.push(b)
    waits.set(b, waits.get(b)! + 1)
  }
  const result: number[] = []
  const done = new Set<number>()
  let ready = visible.filter((i) => !waits.get(i))
  while (result.length < visible.length) {
    if (!ready.length) {
      const next = visible
        .filter((i) => !done.has(i))
        .sort(
          (a, b) =>
            waits.get(a)! - waits.get(b)! || polys[a].depth - polys[b].depth
        )[0]
      waits.set(next, 0)
      ready = [next]
    }
    ready.sort((a, b) => polys[a].depth - polys[b].depth)
    const id = ready.shift()!
    if (done.has(id)) continue
    done.add(id)
    result.push(id)
    for (const b of out.get(id)!) {
      waits.set(b, waits.get(b)! - 1)
      if (!waits.get(b) && !done.has(b)) ready.push(b)
    }
  }
  return {
    list: result,
    rims: visibleRims(rims, second, (id) => solid[id], box, res, 6),
  }
}

export interface Drawing {
  viewBox: [number, number, number, number]
  size: [number, number, number]
  body: string
  classes: Set<string>
}

const STEP = 3

function ink(rims: Rim[], grid: number) {
  const next = new Map<string, [string, number[]][]>()
  const key = (x: number, y: number) => `${x},${y}`
  for (const { a, b } of rims) {
    const [p, q] = [a, b].map(([x, y]) => [
      Math.round(x * grid),
      Math.round(y * grid),
    ])
    const [kp, kq] = [key(p[0], p[1]), key(q[0], q[1])]
    if (kp === kq) continue
    next.set(kp, [...(next.get(kp) ?? []), [kq, q]])
    next.set(kq, [...(next.get(kq) ?? []), [kp, p]])
  }
  const take = (from: string) => {
    const hop = next.get(from)?.pop()
    if (!hop) return null
    const back = next.get(hop[0])!
    const i = back.findIndex(([k]) => k === from)
    if (i >= 0) back.splice(i, 1)
    return hop
  }
  let d = ""
  for (const start of next.keys())
    for (let hop = take(start); hop; hop = take(start)) {
      let [x, y] = start.split(",").map(Number)
      d += `M${x}${y < 0 ? "" : " "}${y}l`
      let open = false
      while (hop) {
        const [[qx, qy], at]: [number[], string] = [hop[1], hop[0]]
        const [dx, dy] = [qx - x, qy - y]
        d += `${open && dx >= 0 ? " " : ""}${dx}${dy < 0 ? "" : " "}${dy}`
        open = true
        ;[x, y] = [qx, qy]
        hop = take(at)
      }
    }
  return d
}

export function draw(
  model: Model,
  turn: Turn,
  options: { flat?: boolean; px?: number } = {}
): Drawing {
  const { polys, rims } = polygons(model, TURNS[turn])
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of polys)
    for (const [x, y] of p.pts) {
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  const grid = Math.max(box.w, box.h) < 60 ? 40 : 10
  const path = (pts: [number, number, number][]) => {
    let [px, py] = [Math.round(pts[0][0] * grid), Math.round(pts[0][1] * grid)]
    let d = `M${px}${py < 0 ? "" : " "}${py}`
    let open = false
    for (const [x, y] of pts.slice(1)) {
      const [qx, qy] = [Math.round(x * grid), Math.round(y * grid)]
      const [dx, dy] = [qx - px, qy - py]
      if (!dx && !dy) continue
      d += `${open ? (dx < 0 ? "" : " ") : "l"}${dx}${dy < 0 ? "" : " "}${dy}`
      open = true
      px = qx
      py = qy
    }
    return open ? `${d}z` : ""
  }
  const clear = (p: Poly) => Boolean(OPACITY[model.mats[p.mat]?.k])
  const classes = new Set<string>()
  const runs: { look: string; d: string }[] = []
  const { list, rims: lines } = order(
    polys,
    rims,
    clear,
    box,
    options.px ?? 460
  )
  for (const id of list) {
    const p = polys[id]
    const mat = model.mats[p.mat] ?? { c: "#cccccc", k: "paint" as Kind }
    const tone = Math.round((p.shade * 100) / STEP) * STEP
    const line = p.quiet ? tone : Math.max(20, tone - 15)
    const alpha = OPACITY[mat.k]
    const main = p.mat === model.main
    let look = `fill="${mixBlack(mat.c, tone / 100)}" stroke="${mixBlack(mat.c, line / 100)}"`
    if (alpha) look += ` fill-opacity="${alpha}"`
    if (mat.k === "bulb")
      look = `class="lamp" fill="${mat.c}" stroke="${mat.c}"`
    else if (main && !options.flat) {
      const name = `t${tone}-${line}`
      classes.add(name)
      look = `class="${name}"`
    }
    const d = path(p.pts)
    if (!d) continue
    const last = runs[runs.length - 1]
    if (last && last.look === look && !alpha) last.d += d
    else runs.push({ look, d })
  }
  const inks = [
    ["#000", 0.36, false],
    ["#fff", 0.26, true],
  ] as const
  for (const [color, alpha, pale] of inks) {
    const d = ink(
      lines.filter((r) => r.pale === pale),
      grid
    )
    if (d)
      runs.push({
        look: `fill="none" stroke="${color}" stroke-opacity="${alpha}" stroke-linecap="round"`,
        d,
      })
  }
  const pad = 0.8
  const [w, d, h] = model.size
  const flip = TURNS[turn] % 180 !== 0
  return {
    viewBox: [
      Math.floor((x0 - pad) * 10) / 10,
      Math.floor((y0 - pad) * 10) / 10,
      Math.ceil((box.w + pad * 2) * 10) / 10,
      Math.ceil((box.h + pad * 2) * 10) / 10,
    ],
    size: [flip ? d : w, h, flip ? w : d].map(
      (v) => Math.round((v / UNIT_CM) * 1000) / 1000
    ) as [number, number, number],
    body: `<g transform="scale(${1 / grid})">${runs.map((r) => `<path ${r.look} d="${r.d}"/>`).join("")}</g>`,
    classes,
  }
}

export function tintRules(classes: Iterable<string>) {
  return [...classes]
    .map((name) => {
      const [a, b] = name.slice(1).split("-")
      return `.${name}{fill:color-mix(in srgb,var(--tint,var(--main)) ${a}%,#000);stroke:color-mix(in srgb,var(--tint,var(--main)) ${b}%,#000)}`
    })
    .join("")
}

export function drawSheet(model: Model, id: string, turns: Turn[]) {
  const classes = new Set<string>()
  const views = turns.map((turn) => {
    const d = draw(model, turn)
    d.classes.forEach((c) => classes.add(c))
    return { turn, ...d }
  })
  const main = model.mats[model.main]?.c ?? "#cccccc"
  const symbols = views
    .map(
      (v) =>
        `<symbol id="${id}-${v.turn}" viewBox="${v.viewBox.join(" ")}" overflow="visible"><g style="--main:${main}" stroke-width=".7" stroke-linejoin="round">${v.body}</g></symbol>`
    )
    .join("")
  const first = views[0].viewBox
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${first.join(" ")}"><style>symbol path{vector-effect:non-scaling-stroke}${tintRules(classes)}</style>${symbols}<use href="#${id}-${turns[0]}" x="${first[0]}" y="${first[1]}" width="${first[2]}" height="${first[3]}"/></svg>`
  return {
    svg,
    sprites: Object.fromEntries(
      views.map((v) => [v.turn, { viewBox: v.viewBox, size: v.size }])
    ),
  }
}
