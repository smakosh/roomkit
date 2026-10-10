import { readFileSync } from "node:fs"
import { join } from "node:path"

export const SCALE = 100
const COS30 = Math.cos(Math.PI / 6)
const SIN30 = 0.5
const R2 = Math.SQRT1_2

export function project([x, y, z]) {
  return [
    R2 * (x - z) * SCALE,
    (SIN30 * R2 * (x + z) - COS30 * y) * SCALE,
    COS30 * R2 * (x + z) + SIN30 * y,
  ]
}

const VIEW = normalize([COS30 * R2, SIN30, COS30 * R2])
const LIGHT = normalize([0.45, 1, 0.8])

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function loadModel(dir, name) {
  const mtl = {}
  let cur = null
  for (const line of readFileSync(join(dir, `${name}.mtl`), "utf8").split(
    "\n"
  )) {
    const p = line.trim().split(/\s+/)
    if (p[0] === "newmtl") cur = mtl[p[1]] = [1, 1, 1]
    else if (p[0] === "Kd" && cur) {
      cur[0] = +p[1]
      cur[1] = +p[2]
      cur[2] = +p[3]
    }
  }
  const verts = []
  const tris = []
  let mat = "_defaultMat"
  for (const line of readFileSync(join(dir, `${name}.obj`), "utf8").split(
    "\n"
  )) {
    const p = line.trim().split(/\s+/)
    if (p[0] === "v") verts.push([+p[1], +p[2], +p[3]])
    else if (p[0] === "usemtl") mat = p[1]
    else if (p[0] === "f") {
      const idx = p.slice(1).map((s) => parseInt(s.split("/")[0], 10) - 1)
      for (let i = 1; i < idx.length - 1; i++)
        tris.push({ v: [idx[0], idx[i], idx[i + 1]], mat })
    }
  }
  return { verts, tris, mtl }
}

export function transformModel(model, deg) {
  const t = (deg * Math.PI) / 180
  const c = Math.round(Math.cos(t) * 1e9) / 1e9
  const s = Math.round(Math.sin(t) * 1e9) / 1e9
  let verts = model.verts.map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c])
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (const v of verts)
    for (let i = 0; i < 3; i++) {
      if (v[i] < min[i]) min[i] = v[i]
      if (v[i] > max[i]) max[i] = v[i]
    }
  verts = verts.map((v) => [
    v[0] - min[0],
    v[1] - Math.min(0, min[1]),
    v[2] - min[2],
  ])
  const size = [max[0] - min[0], max[1] - Math.min(0, min[1]), max[2] - min[2]]
  return { ...model, verts, size }
}

function buildPolygons(model) {
  const { verts, tris } = model
  const faces = []
  for (const t of tris) {
    const [a, b, c] = t.v.map((i) => verts[i])
    const n = cross(sub(b, a), sub(c, a))
    const area = Math.hypot(...n)
    if (area < 1e-9) continue
    faces.push({ loop: [...t.v], mat: t.mat, n: normalize(n), tris: [t.v] })
  }
  const key = (a, b) => `${a},${b}`
  let merged = true
  while (merged) {
    merged = false
    const edgeMap = new Map()
    faces.forEach((f, fi) => {
      if (f.dead) return
      for (let i = 0; i < f.loop.length; i++)
        edgeMap.set(key(f.loop[i], f.loop[(i + 1) % f.loop.length]), fi)
    })
    for (let fi = 0; fi < faces.length; fi++) {
      const f = faces[fi]
      if (f.dead) continue
      for (let i = 0; i < f.loop.length && !f.dead; i++) {
        const a = f.loop[i]
        const b = f.loop[(i + 1) % f.loop.length]
        const gi = edgeMap.get(key(b, a))
        if (gi === undefined || gi === fi) continue
        const g = faces[gi]
        if (g.dead || g.mat !== f.mat || dot(g.n, f.n) < 0.9999) continue
        const j = g.loop.indexOf(b)
        if (g.loop[(j + 1) % g.loop.length] !== a) continue
        const rest = []
        for (let k = 2; k < g.loop.length; k++)
          rest.push(g.loop[(j + k) % g.loop.length])
        if (rest.some((v) => f.loop.includes(v))) continue
        const loop = [
          ...f.loop.slice(0, i + 1),
          ...rest,
          ...f.loop.slice(i + 1),
        ]
        f.loop = loop
        f.tris = [...f.tris, ...g.tris]
        g.dead = true
        merged = true
        break
      }
    }
  }
  return faces.filter((f) => !f.dead).map(simplifyLoop(verts))
}

const simplifyLoop = (verts) => (f) => {
  const loop = f.loop.filter((v, i, arr) => {
    const p = verts[arr[(i - 1 + arr.length) % arr.length]]
    const q = verts[v]
    const r = verts[arr[(i + 1) % arr.length]]
    const c = cross(sub(q, p), sub(r, q))
    return Math.hypot(...c) > 1e-7
  })
  return { ...f, loop: loop.length >= 3 ? loop : f.loop }
}

function rasterOrder(polys, pv, box) {
  const span = Math.max(box.w, box.h)
  const res = 640 / span
  const W = Math.ceil(box.w * res) + 2
  const H = Math.ceil(box.h * res) + 2
  const fragPix = []
  const fragDepth = []
  const fragPoly = []
  polys.forEach((poly, pi) => {
    for (const tri of poly.tris) {
      const p = tri.map((i) => pv[i])
      const xs = p.map((q) => (q[0] - box.x) * res)
      const ys = p.map((q) => (q[1] - box.y) * res)
      const area =
        (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0])
      if (Math.abs(area) < 1e-9) continue
      const x0 = Math.max(0, Math.floor(Math.min(...xs)))
      const x1 = Math.min(W - 1, Math.ceil(Math.max(...xs)))
      const y0 = Math.max(0, Math.floor(Math.min(...ys)))
      const y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)))
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5
          const py = y + 0.5
          const w0 =
            ((xs[1] - px) * (ys[2] - py) - (xs[2] - px) * (ys[1] - py)) / area
          const w1 =
            ((xs[2] - px) * (ys[0] - py) - (xs[0] - px) * (ys[2] - py)) / area
          const w2 = 1 - w0 - w1
          if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue
          fragPix.push(y * W + x)
          fragDepth.push(w0 * p[0][2] + w1 * p[1][2] + w2 * p[2][2])
          fragPoly.push(pi)
        }
    }
  })
  const order = fragPix.map((_, i) => i)
  order.sort((a, b) => fragPix[a] - fragPix[b] || fragDepth[a] - fragDepth[b])
  const visible = new Set()
  const edges = new Map()
  for (let k = 0; k < order.length; k++) {
    const i = order[k]
    const next = order[k + 1]
    if (next === undefined || fragPix[next] !== fragPix[i]) {
      visible.add(fragPoly[i])
      continue
    }
    const a = fragPoly[i]
    const b = fragPoly[next]
    if (a === b || fragDepth[next] - fragDepth[i] < 1e-5) continue
    const ek = a * 100000 + b
    edges.set(ek, (edges.get(ek) || 0) + 1)
  }
  const ids = [...visible]
  const inSet = new Set(ids)
  const out = new Map(ids.map((id) => [id, []]))
  const indeg = new Map(ids.map((id) => [id, 0]))
  for (const [ek, w] of edges) {
    const a = Math.floor(ek / 100000)
    const b = ek % 100000
    if (!inSet.has(a) || !inSet.has(b)) continue
    const rev = edges.get(b * 100000 + a) || 0
    if (rev > w || (rev === w && a > b)) continue
    out.get(a).push(b)
    indeg.set(b, indeg.get(b) + 1)
  }
  const depthOf = (id) => polys[id].depth
  const result = []
  const done = new Set()
  let ready = ids.filter((id) => indeg.get(id) === 0)
  while (result.length < ids.length) {
    if (!ready.length) {
      const remaining = ids.filter((id) => !done.has(id))
      remaining.sort(
        (a, b) => indeg.get(a) - indeg.get(b) || depthOf(a) - depthOf(b)
      )
      ready = [remaining[0]]
      indeg.set(remaining[0], 0)
    }
    ready.sort((a, b) => depthOf(a) - depthOf(b))
    const id = ready.shift()
    if (done.has(id)) continue
    done.add(id)
    result.push(id)
    for (const b of out.get(id)) {
      indeg.set(b, indeg.get(b) - 1)
      if (indeg.get(b) === 0 && !done.has(b)) ready.push(b)
    }
  }
  return result
}

export function renderModel(model, materialFor, ambient = 0.55) {
  const polys = buildPolygons(model)
  const pv = model.verts.map(project)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of pv) {
    minX = Math.min(minX, p[0])
    minY = Math.min(minY, p[1])
    maxX = Math.max(maxX, p[0])
    maxY = Math.max(maxY, p[1])
  }
  for (const poly of polys) {
    poly.depth = poly.loop.reduce((s, i) => s + pv[i][2], 0) / poly.loop.length
  }
  const box = { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
  const order = rasterOrder(polys, pv, box)
  const paths = []
  for (const id of order) {
    const poly = polys[id]
    let n = poly.n
    if (dot(n, VIEW) < 0) n = [-n[0], -n[1], -n[2]]
    const light = Math.max(0, dot(n, LIGHT))
    const shade = ambient + (1 - ambient) * light
    const cls = materialFor(poly.mat, shade, model.mtl[poly.mat] || [1, 1, 1])
    const d =
      "M" +
      poly.loop.map((i) => `${fmt(pv[i][0])} ${fmt(pv[i][1])}`).join("L") +
      "Z"
    paths.push({ cls, d })
  }
  const pad = 1
  return {
    viewBox: [minX - pad, minY - pad, box.w + pad * 2, box.h + pad * 2].map(
      (v) => Math.round(v * 10) / 10
    ),
    paths,
  }
}

const fmt = (v) => {
  const r = Math.round(v * 10) / 10
  return Object.is(r, -0) ? "0" : String(r)
}
