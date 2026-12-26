import type { Geo, Leaf, LeafShape, LeafStyle, Part, V2, V3 } from "./types"

export interface Face {
  i: number[]
  smooth: boolean
  quiet?: boolean
  tri?: [number, number, number][]
}

export interface Solid {
  v: [number, number, number][]
  f: Face[]
}

export type Detail = "draw" | "full"

type P3 = [number, number, number]

const TAU = Math.PI * 2

export const sub = (a: V3, b: V3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const add = (a: V3, b: V3): P3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const mul = (a: V3, k: number): P3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V3, b: V3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2])
export const norm = (a: V3): P3 => {
  const l = len(a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

export type M3 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]

export function rotationOf([x, y, z]: V3): M3 {
  const [a, b, c] = [x, y, z].map((d) => (d * Math.PI) / 180)
  const [cx, sx, cy, sy, cz, sz] = [
    Math.cos(a),
    Math.sin(a),
    Math.cos(b),
    Math.sin(b),
    Math.cos(c),
    Math.sin(c),
  ]
  return [
    cy * cz + sy * sx * sz,
    -cy * sz + sy * sx * cz,
    sy * cx,
    cx * sz,
    cx * cz,
    -sx,
    -sy * cz + cy * sx * sz,
    sy * sz + cy * sx * cz,
    cy * cx,
  ]
}

export const turn = (m: M3, [x, y, z]: V3): P3 => [
  m[0] * x + m[1] * y + m[2] * z,
  m[3] * x + m[4] * y + m[5] * z,
  m[6] * x + m[7] * y + m[8] * z,
]

function box([w, h, d]: V3, r: number): Solid {
  const [x, y, z] = [w / 2, h / 2, d / 2]
  const b = Math.min(r, x * 0.9, y * 0.9, z * 0.9)
  if (b < 0.02)
    return {
      v: [
        [-x, -y, z],
        [x, -y, z],
        [x, y, z],
        [-x, y, z],
        [-x, -y, -z],
        [x, -y, -z],
        [x, y, -z],
        [-x, y, -z],
      ],
      f: [
        [0, 1, 2, 3],
        [5, 4, 7, 6],
        [1, 5, 6, 2],
        [4, 0, 3, 7],
        [3, 2, 6, 7],
        [4, 5, 1, 0],
      ].map((i) => ({ i, smooth: false })),
    }
  const v: P3[] = []
  const at = (sx: number, sy: number, sz: number, axis: 0 | 1 | 2) => {
    const p: P3 = [
      sx * (axis === 0 ? x : x - b),
      sy * (axis === 1 ? y : y - b),
      sz * (axis === 2 ? z : z - b),
    ]
    v.push(p)
    return v.length - 1
  }
  const id: Record<string, number> = {}
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1])
        for (const a of [0, 1, 2] as const)
          id[`${sx},${sy},${sz},${a}`] = at(sx, sy, sz, a)
  const g = (sx: number, sy: number, sz: number, a: number) =>
    id[`${sx},${sy},${sz},${a}`]
  const quads: number[][] = [
    [g(-1, -1, 1, 2), g(1, -1, 1, 2), g(1, 1, 1, 2), g(-1, 1, 1, 2)],
    [g(1, -1, -1, 2), g(-1, -1, -1, 2), g(-1, 1, -1, 2), g(1, 1, -1, 2)],
    [g(1, -1, 1, 0), g(1, -1, -1, 0), g(1, 1, -1, 0), g(1, 1, 1, 0)],
    [g(-1, -1, -1, 0), g(-1, -1, 1, 0), g(-1, 1, 1, 0), g(-1, 1, -1, 0)],
    [g(-1, 1, 1, 1), g(1, 1, 1, 1), g(1, 1, -1, 1), g(-1, 1, -1, 1)],
    [g(-1, -1, -1, 1), g(1, -1, -1, 1), g(1, -1, 1, 1), g(-1, -1, 1, 1)],
  ]
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      quads.push([
        g(sx, -1, sz, 0),
        g(sx, -1, sz, 2),
        g(sx, 1, sz, 2),
        g(sx, 1, sz, 0),
      ])
  for (const sy of [-1, 1])
    for (const sz of [-1, 1])
      quads.push([
        g(-1, sy, sz, 1),
        g(-1, sy, sz, 2),
        g(1, sy, sz, 2),
        g(1, sy, sz, 1),
      ])
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      quads.push([
        g(sx, sy, -1, 0),
        g(sx, sy, -1, 1),
        g(sx, sy, 1, 1),
        g(sx, sy, 1, 0),
      ])
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1])
        quads.push([g(sx, sy, sz, 0), g(sx, sy, sz, 1), g(sx, sy, sz, 2)])
  return outward({ v, f: quads.map((i) => ({ i, smooth: false })) })
}

function outward(s: Solid, centre: V3 = [0, 0, 0]): Solid {
  for (const f of s.f) {
    const n = faceNormal(s.v, f.i)
    const c = mul(
      f.i.reduce<P3>((a, k) => add(a, s.v[k]), [0, 0, 0]),
      1 / f.i.length
    )
    if (dot(n, sub(c, centre)) < 0) f.i.reverse()
  }
  return s
}

export function faceNormal(v: V3[], i: number[]): P3 {
  const n: P3 = [0, 0, 0]
  for (let k = 0; k < i.length; k++) {
    const a = v[i[k]]
    const b = v[i[(k + 1) % i.length]]
    n[0] += (a[1] - b[1]) * (a[2] + b[2])
    n[1] += (a[2] - b[2]) * (a[0] + b[0])
    n[2] += (a[0] - b[0]) * (a[1] + b[1])
  }
  return norm(n)
}

function cyl(r: number, r2: number, h: number, n: number): Solid {
  const v: P3[] = []
  const f: Face[] = []
  const turnBy = n <= 8 ? Math.PI / n : 0
  for (const [rad, y] of [
    [r, -h / 2],
    [r2, h / 2],
  ])
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + turnBy
      v.push([Math.sin(a) * rad, y, Math.cos(a) * rad])
    }
  for (let k = 0; k < n; k++) {
    const q = (k + 1) % n
    f.push({ i: [k, q, n + q, n + k], smooth: n > 8 })
  }
  if (r2 > 0.01)
    f.push({ i: Array.from({ length: n }, (_, k) => n + k), smooth: false })
  if (r > 0.01)
    f.push({ i: Array.from({ length: n }, (_, k) => n - 1 - k), smooth: false })
  return { v, f }
}

function lathe(pts: V2[], n: number): Solid {
  const v: P3[] = []
  const f: Face[] = []
  const rings = pts.map(([r, y]) => {
    if (r < 0.01) {
      v.push([0, y, 0])
      return [v.length - 1]
    }
    const start = v.length
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU
      v.push([Math.sin(a) * r, y, Math.cos(a) * r])
    }
    return Array.from({ length: n }, (_, k) => start + k)
  })
  for (let j = 0; j < rings.length - 1; j++) {
    const [a, b] = [rings[j], rings[j + 1]]
    const flat = Math.abs(pts[j][1] - pts[j + 1][1]) < 0.02
    for (let k = 0; k < n; k++) {
      const q = (k + 1) % n
      if (a.length === 1 && b.length === 1) continue
      const look = { smooth: !flat, quiet: flat }
      if (a.length === 1) f.push({ i: [a[0], b[q], b[k]], ...look })
      else if (b.length === 1) f.push({ i: [a[k], a[q], b[0]], ...look })
      else f.push({ i: [a[k], a[q], b[q], b[k]], ...look })
    }
  }
  return { v, f }
}

function fillet(path: V3[], radius: number, closed: boolean, steps: number) {
  if (radius <= 0) return path.map((p) => [...p] as P3)
  const out: P3[] = []
  const n = path.length
  for (let k = 0; k < n; k++) {
    const p = path[k]
    if (!closed && (k === 0 || k === n - 1)) {
      out.push([...p] as P3)
      continue
    }
    const a = path[(k - 1 + n) % n]
    const b = path[(k + 1) % n]
    const da = sub(a, p)
    const db = sub(b, p)
    const la = len(da)
    const lb = len(db)
    const cosine = dot(da, db) / (la * lb || 1)
    if (cosine < -0.999) {
      out.push([...p] as P3)
      continue
    }
    const cut = Math.min(
      radius / Math.tan(Math.acos(Math.max(-1, Math.min(1, cosine))) / 2),
      la * 0.49,
      lb * 0.49
    )
    const s = add(p, mul(norm(da), cut))
    const e = add(p, mul(norm(db), cut))
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      out.push(
        add(
          add(mul(s, (1 - t) * (1 - t)), mul(p, 2 * t * (1 - t))),
          mul(e, t * t)
        )
      )
    }
  }
  return out
}

function tube(
  path: V3[],
  r: number,
  f: number,
  closed: boolean,
  n: number,
  steps: number
): Solid {
  const pts = fillet(path, f, closed, steps)
  const v: P3[] = []
  const faces: Face[] = []
  const count = pts.length
  let up: P3 = [0, 1, 0]
  for (let k = 0; k < count; k++) {
    const a = pts[closed ? (k - 1 + count) % count : Math.max(0, k - 1)]
    const b = pts[closed ? (k + 1) % count : Math.min(count - 1, k + 1)]
    const dir = norm(sub(b, a))
    if (Math.abs(dot(up, dir)) > 0.95)
      up = Math.abs(dir[0]) < 0.7 ? [1, 0, 0] : [0, 0, 1]
    const side = norm(cross(dir, up))
    up = norm(cross(side, dir))
    for (let j = 0; j < n; j++) {
      const t = (j / n) * TAU + Math.PI / n
      v.push(
        add(pts[k], add(mul(side, Math.cos(t) * r), mul(up, Math.sin(t) * r)))
      )
    }
  }
  const last = closed ? count : count - 1
  for (let k = 0; k < last; k++)
    for (let j = 0; j < n; j++) {
      const q = (j + 1) % n
      const m = (k + 1) % count
      faces.push({
        i: [k * n + j, m * n + j, m * n + q, k * n + q],
        smooth: true,
      })
    }
  if (!closed) {
    faces.push({
      i: Array.from({ length: n }, (_, j) => j),
      smooth: false,
    })
    faces.push({
      i: Array.from({ length: n }, (_, j) => (count - 1) * n + n - 1 - j),
      smooth: false,
    })
  }
  return { v, f: faces }
}

const area2 = (pts: V2[]) =>
  pts.reduce((s, [x, y], k) => {
    const [a, b] = pts[(k + 1) % pts.length]
    return s + x * b - a * y
  }, 0)

export function triangulate(pts: V2[]): [number, number, number][] {
  const idx = pts.map((_, k) => k)
  if (area2(pts) < 0) idx.reverse()
  const out: [number, number, number][] = []
  const inside = (p: V2, a: V2, b: V2, c: V2) => {
    const s = (u: V2, w: V2, q: V2) =>
      (w[0] - u[0]) * (q[1] - u[1]) - (w[1] - u[1]) * (q[0] - u[0])
    return s(a, b, p) >= -1e-9 && s(b, c, p) >= -1e-9 && s(c, a, p) >= -1e-9
  }
  let guard = 0
  while (idx.length > 3 && guard++ < 4000) {
    let cut = false
    for (let k = 0; k < idx.length; k++) {
      const [a, b, c] = [
        idx[(k - 1 + idx.length) % idx.length],
        idx[k],
        idx[(k + 1) % idx.length],
      ]
      const [A, B, C] = [pts[a], pts[b], pts[c]]
      if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) <= 1e-9)
        continue
      if (
        idx.some(
          (q) => q !== a && q !== b && q !== c && inside(pts[q], A, B, C)
        )
      )
        continue
      out.push([a, b, c])
      idx.splice(k, 1)
      cut = true
      break
    }
    if (!cut) idx.splice(0, 1)
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]])
  return out
}

const convex = (pts: V2[]) => {
  let sign = 0
  for (let k = 0; k < pts.length; k++) {
    const [a, b, c] = [
      pts[k],
      pts[(k + 1) % pts.length],
      pts[(k + 2) % pts.length],
    ]
    const s = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
    if (Math.abs(s) < 1e-9) continue
    if (sign && Math.sign(s) !== sign) return false
    sign = Math.sign(s)
  }
  return true
}

function prism(raw: V2[], d: number, smooth: boolean): Solid {
  const pts = area2(raw) < 0 ? [...raw].reverse() : raw
  const n = pts.length
  const v: P3[] = [
    ...pts.map(([x, y]): P3 => [x, y, d / 2]),
    ...pts.map(([x, y]): P3 => [x, y, -d / 2]),
  ]
  const f: Face[] = []
  if (convex(pts)) {
    f.push({ i: pts.map((_, k) => k), smooth: false })
    f.push({ i: pts.map((_, k) => 2 * n - 1 - k), smooth: false })
  } else {
    const cuts = triangulate(pts)
    f.push({ i: pts.map((_, k) => k), smooth: false, tri: cuts })
    f.push({
      i: pts.map((_, k) => 2 * n - 1 - k),
      smooth: false,
      tri: cuts.map(([a, b, c]) => [n + c, n + b, n + a]),
    })
  }
  for (let k = 0; k < n; k++) {
    const q = (k + 1) % n
    f.push({ i: [k, n + k, n + q, q], smooth })
  }
  return { v, f }
}

function pad([w, h, d]: V3, r: number, puff: number, n: number): Solid {
  const v: P3[] = []
  const f: Face[] = []
  const half: P3 = [w / 2, h / 2, d / 2]
  const rad = Math.max(0.1, Math.min(r, ...half.map((x) => x * 0.98)))
  const steps = (size: number) => {
    const inner = Math.max(0, size / 2 - rad)
    const out: number[] = []
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * (Math.PI / 2)
      out.push(-inner - rad * Math.cos(a))
    }
    const mid = inner > rad * 0.6 ? 2 : 1
    for (let k = 1; k < mid; k++) out.push(-inner + (k / mid) * inner * 2)
    for (let k = n; k >= 0; k--) {
      const a = (k / n) * (Math.PI / 2)
      out.push(inner + rad * Math.cos(a))
    }
    return out
  }
  const grid = [steps(w), steps(h), steps(d)]
  const key = new Map<string, number>()
  const place = (p: P3) => {
    const q: P3 = [...p]
    const core = half.map((x) => Math.max(0, x - rad))
    const c = p.map((x, k) => Math.max(-core[k], Math.min(core[k], x))) as P3
    const dir = sub(p, c)
    const l = len(dir)
    if (l > 1e-6) for (let k = 0; k < 3; k++) q[k] = c[k] + (dir[k] / l) * rad
    if (puff) {
      const [u, t, s] = [q[0] / half[0], q[1] / half[1], q[2] / half[2]]
      const bulge = (a: number, b: number) =>
        Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b)
      const thin = h <= w && h <= d ? 1 : d <= w && d <= h ? 2 : 0
      if (thin === 1) q[1] += Math.sign(t) * Math.abs(t) * puff * bulge(u, s)
      if (thin === 2) q[2] += Math.sign(s) * Math.abs(s) * puff * bulge(u, t)
      if (thin === 0) q[0] += Math.sign(u) * Math.abs(u) * puff * bulge(t, s)
    }
    const id = q.map((x) => x.toFixed(3)).join()
    let i = key.get(id)
    if (i === undefined) {
      i = v.push(q) - 1
      key.set(id, i)
    }
    return i
  }
  const side = (axis: 0 | 1 | 2, sign: 1 | -1) => {
    const [a, b] = axis === 0 ? [2, 1] : axis === 1 ? [0, 2] : [0, 1]
    const [ga, gb] = [grid[a], grid[b]]
    for (let i = 0; i < ga.length - 1; i++)
      for (let j = 0; j < gb.length - 1; j++) {
        const corner = (x: number, y: number) => {
          const p: P3 = [0, 0, 0]
          p[axis] = sign * half[axis]
          p[a] = x
          p[b] = y
          return place(p)
        }
        const q = [
          corner(ga[i], gb[j]),
          corner(ga[i + 1], gb[j]),
          corner(ga[i + 1], gb[j + 1]),
          corner(ga[i], gb[j + 1]),
        ].filter((x, k, all) => all.indexOf(x) === k)
        if (q.length > 2) f.push({ i: q, smooth: true })
      }
  }
  for (const axis of [0, 1, 2] as const)
    for (const sign of [1, -1] as const) side(axis, sign)
  return outward({ v, f })
}

const widthAt = (w: number | number[], t: number) => {
  if (typeof w === "number") return w
  const x = t * (w.length - 1)
  const k = Math.min(w.length - 2, Math.floor(x))
  return w[k] + (w[k + 1] - w[k]) * (x - k)
}

export function spline(pts: V2[], per: number): V2[] {
  if (pts.length < 3 || per < 2) return [...pts]
  const out: V2[] = []
  for (let k = 0; k < pts.length - 1; k++) {
    const [p0, p1, p2, p3] = [
      pts[Math.max(0, k - 1)],
      pts[k],
      pts[k + 1],
      pts[Math.min(pts.length - 1, k + 2)],
    ]
    for (let j = 0; j < per; j++) {
      const t = j / per
      const at = (i: 0 | 1) =>
        0.5 *
        (2 * p1[i] +
          (p2[i] - p0[i]) * t +
          (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t +
          (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t * t * t)
      out.push([at(0), at(1)])
    }
  }
  out.push(pts[pts.length - 1])
  return out
}

function shell(
  pts: V2[],
  w: number | number[],
  bend: number[],
  th: number,
  across: number,
  soft = false
): Solid {
  const v: P3[] = []
  const f: Face[] = []
  const rows = pts.length
  const cols = across + 1
  const normals = pts.map((_, k): V2 => {
    const a = pts[Math.max(0, k - 1)]
    const b = pts[Math.min(rows - 1, k + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]
  })
  const run = pts.map(() => 0)
  for (let k = 1; k < rows; k++)
    run[k] =
      run[k - 1] +
      Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])
  const taper = (x: number) => Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 5))
  for (const face of [1, -1])
    for (let k = 0; k < rows; k++) {
      const [nz, ny] = normals[k]
      const t = k / (rows - 1)
      const width = widthAt(w, t)
      const cup = widthAt(bend, t)
      const end = soft ? taper((run[k] / (run[rows - 1] || 1)) * 2 - 1) : 1
      for (let j = 0; j < cols; j++) {
        const u = soft
          ? Math.sin((j / across - 0.5) * Math.PI)
          : (j / across) * 2 - 1
        const half = (th / 2) * (soft ? end * taper(u) : 1)
        const off = cup * u * u + face * half
        v.push([(u * width) / 2, pts[k][1] + ny * off, pts[k][0] + nz * off])
      }
    }
  const at = (layer: number, k: number, j: number) =>
    layer * rows * cols + k * cols + j
  const curved = rows > 2 || bend.some((c) => Math.abs(c) > 0.01)
  const face = (i: number[], dir: V3, smooth: boolean) => {
    if (dot(faceNormal(v, i), dir) < 0) i.reverse()
    f.push({ i, smooth })
  }
  for (let k = 0; k < rows - 1; k++) {
    const [nz, ny] = [
      normals[k][0] + normals[k + 1][0],
      normals[k][1] + normals[k + 1][1],
    ]
    for (let j = 0; j < across; j++) {
      face(
        [at(0, k, j), at(0, k, j + 1), at(0, k + 1, j + 1), at(0, k + 1, j)],
        [0, ny, nz],
        curved
      )
      face(
        [at(1, k, j), at(1, k, j + 1), at(1, k + 1, j + 1), at(1, k + 1, j)],
        [0, -ny, -nz],
        curved
      )
    }
    face(
      [at(0, k, 0), at(1, k, 0), at(1, k + 1, 0), at(0, k + 1, 0)],
      [-1, 0, 0],
      false
    )
    face(
      [
        at(0, k, across),
        at(1, k, across),
        at(1, k + 1, across),
        at(0, k + 1, across),
      ],
      [1, 0, 0],
      false
    )
  }
  const along = (k: number, q: number): V3 => [
    0,
    pts[k][1] - pts[q][1],
    pts[k][0] - pts[q][0],
  ]
  for (let j = 0; j < across; j++) {
    face(
      [at(0, 0, j), at(0, 0, j + 1), at(1, 0, j + 1), at(1, 0, j)],
      along(0, 1),
      false
    )
    const e = rows - 1
    face(
      [at(0, e, j), at(0, e, j + 1), at(1, e, j + 1), at(1, e, j)],
      along(e, e - 1),
      false
    )
  }
  return { v, f }
}

export function randomFrom(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

const LEAF: Record<LeafStyle, { l: number; w: number; bend: number }> = {
  tree: { l: 0.3, w: 0.62, bend: 0.25 },
  palm: { l: 0.62, w: 0.12, bend: 0.75 },
  blade: { l: 1, w: 0.09, bend: 0.12 },
  bush: { l: 0.3, w: 0.55, bend: 0.3 },
  trail: { l: 0.16, w: 0.7, bend: 0.2 },
  round: { l: 0.24, w: 0.95, bend: 0.12 },
  fern: { l: 0.55, w: 0.2, bend: 0.55 },
  petal: { l: 0.22, w: 0.8, bend: 0.3 },
}

function leaves(
  style: LeafStyle,
  n: number,
  [w, h, d]: V3,
  seed: number,
  segments: number
): Solid {
  const rnd = randomFrom(seed)
  const v: P3[] = []
  const f: Face[] = []
  const shape = LEAF[style]
  const rad = Math.min(w, d) / 2
  for (let k = 0; k < n; k++) {
    const yaw = (k * 2.39996 + rnd() * 0.6) % TAU
    let from: P3
    let pitch: number
    let size: number
    if (style === "blade" || style === "palm" || style === "fern") {
      const ring = Math.sqrt((k + 0.5) / n)
      from = [
        Math.sin(yaw) * rad * 0.16 * ring,
        -h / 2,
        Math.cos(yaw) * rad * 0.16 * ring,
      ]
      if (style === "palm") from[1] = -h / 2 + h * 0.35
      pitch =
        style === "blade"
          ? 1.5 - ring * 0.42
          : style === "palm"
            ? 1.15 - ring * 0.75
            : 1.25 - ring * 0.7
      size =
        style === "blade"
          ? h * (0.62 + rnd() * 0.38)
          : Math.hypot(rad, h * 0.6) * (0.82 + rnd() * 0.25)
    } else if (style === "trail") {
      const drop = rnd()
      const spread = rad * (0.45 + 0.5 * Math.sqrt(rnd()))
      from = [
        Math.sin(yaw) * spread,
        h / 2 - drop * h * 0.92,
        Math.cos(yaw) * spread,
      ]
      pitch = -0.25 + rnd() * 0.5
      size = Math.max(4, Math.min(w, h) * shape.l) * (0.8 + rnd() * 0.5)
    } else {
      const u = rnd() * 2 - 1
      const ring = Math.sqrt(1 - u * u) * (0.42 + rnd() * 0.54)
      from = [
        Math.sin(yaw) * ring * rad * 0.72,
        u * h * 0.36,
        Math.cos(yaw) * ring * rad * 0.72,
      ]
      pitch = u * 0.7 + 0.25 + (rnd() - 0.5) * 0.5
      size = Math.min(w, h, d * 1.4) * shape.l * (0.85 + rnd() * 0.5)
    }
    const length = style === "blade" ? size : size
    const width = length * shape.w
    const out: P3 = [
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    ]
    const side: P3 = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const start = v.length
    const rows = segments
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const droop = shape.bend * length * t * t * 0.7
      const c = add(from, add(mul(out, length * t), [0, -droop, 0]))
      const half =
        (width / 2) *
        (style === "blade" || style === "palm"
          ? Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) ** 0.7
          : Math.sin(Math.PI * Math.min(0.999, 0.06 + t * 0.94)) ** 0.75)
      const clampIn = (p: P3): P3 => [
        Math.max(-w / 2, Math.min(w / 2, p[0])),
        Math.max(-h / 2, Math.min(h / 2, p[1])),
        Math.max(-d / 2, Math.min(d / 2, p[2])),
      ]
      v.push(clampIn(add(c, mul(side, half))))
      v.push(clampIn(add(c, mul(side, -half))))
    }
    for (let j = 0; j < rows; j++) {
      const q = start + j * 2
      f.push({ i: [q, q + 1, q + 3, q + 2], smooth: false })
    }
  }
  return { v, f }
}

function wrap(
  path: V2[],
  low: number[],
  high: number[],
  th: number,
  lean: number
): Solid {
  const v: P3[] = []
  const f: Face[] = []
  const n = path.length
  const r = Math.min(th * 0.6, 5)
  const across: [side: number, down: number, up: boolean][] = [
    [0.5, 0, false],
    [0.5, 1, true],
    [0.24, 0.16, true],
    [-0.24, 0.16, true],
    [-0.5, 1, true],
    [-0.5, 0, false],
  ]
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)]
    const b = path[Math.min(n - 1, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, nz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    for (const [side, down, up] of across) {
      const off = side * th + (up ? lean * (high[i] - low[i]) : 0)
      v.push([
        path[i][0] + nx * off,
        up ? high[i] - down * r : low[i],
        path[i][1] + nz * off,
      ])
    }
  }
  const m = across.length
  for (let i = 0; i < n - 1; i++)
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % m
      f.push({
        i: [i * m + k, i * m + q, (i + 1) * m + q, (i + 1) * m + k],
        smooth: k < m - 1,
        quiet: true,
      })
    }
  f.push({ i: Array.from({ length: m }, (_, k) => k), smooth: false })
  f.push({
    i: Array.from({ length: m }, (_, k) => (n - 1) * m + m - 1 - k),
    smooth: false,
  })
  const mid = Math.floor((n - 1) / 2) * m
  const probe = f[Math.floor((n - 1) / 2) * m]
  const out = faceNormal(v, probe.i)
  const want = sub(v[mid], v[mid + m - 1])
  if (dot(out, want) < 0) for (const q of f) q.i.reverse()
  return { v, f }
}

const PROFILE: Record<LeafShape, (t: number) => number> = {
  lance: (t) => Math.sin(Math.PI * t ** 0.85) ** 0.9,
  oval: (t) => Math.sin(Math.PI * t ** 0.8) ** 0.62,
  heart: (t) =>
    t < 0.16 ? 0.55 + t * 2.8 : Math.max(0, 1 - ((t - 0.16) / 0.84) ** 1.7),
  round: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
  strap: (t) => Math.min(1, 0.55 + t * 3) * Math.max(0, 1 - t ** 5) ** 0.8,
  split: (t) => Math.sin(Math.PI * (0.1 + t * 0.9) ** 0.8) ** 0.6,
  needle: (t) => Math.max(0, 1 - t ** 6),
}

function foliage(list: Leaf[], full: boolean): Solid {
  const v: P3[] = []
  const f: Face[] = []
  for (const q of list) {
    const rows = q.s === "split" ? 8 : full ? 7 : q.s === "needle" ? 2 : 4
    const [sy, cy] = [Math.sin(q.yaw), Math.cos(q.yaw)]
    let at: P3 = [q.p[0], q.p[1], q.p[2]]
    const spine: number[] = []
    const edges: [number[], number[]] = [[], []]
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const a = q.pitch - q.droop * t
      const [sa, ca] = [Math.sin(a), Math.cos(a)]
      const notch = q.s === "split" && j % 2 === 1 ? 0.5 : 1
      const half = (q.w / 2) * PROFILE[q.s](t) * notch
      spine.push(v.push(at) - 1)
      for (const [k, side] of [
        [0, 1],
        [1, -1],
      ] as const)
        edges[k].push(
          half < 0.004
            ? spine[j]
            : v.push([
                at[0] + side * cy * half - sy * sa * half * 0.34,
                at[1] + ca * half * 0.34,
                at[2] - side * sy * half - cy * sa * half * 0.34,
              ]) - 1
        )
      const step = q.l / rows
      at = [at[0] + sy * ca * step, at[1] + sa * step, at[2] + cy * ca * step]
    }
    const cuts = full ? rows : Math.abs(q.droop) > 0.8 ? 2 : 1
    for (const edge of edges)
      for (let c = 0; c < cuts; c++) {
        const [from, to] = [
          Math.round((c * rows) / cuts),
          Math.round(((c + 1) * rows) / cuts),
        ]
        const ring: number[] = []
        const tri: [number, number, number][] = []
        for (let j = from; j <= to; j++) ring.push(spine[j])
        for (let j = to; j >= from; j--)
          if (edge[j] !== spine[j]) ring.push(edge[j])
        for (let j = from; j < to; j++) {
          if (edge[j + 1] !== spine[j + 1])
            tri.push([spine[j], spine[j + 1], edge[j + 1]])
          if (edge[j] !== spine[j]) tri.push([spine[j], edge[j + 1], edge[j]])
        }
        if (ring.length > 2) f.push({ i: ring, smooth: full, tri })
      }
  }
  return { v, f }
}

export function solidOf(geo: Geo, detail: Detail): Solid {
  const full = detail === "full"
  switch (geo.t) {
    case "box":
      return box(geo.s, full ? (geo.r ?? 0.25) : 0)
    case "cyl": {
      const big = Math.max(geo.r, geo.r2 ?? geo.r)
      return cyl(
        geo.r,
        geo.r2 ?? geo.r,
        geo.h,
        geo.n ??
          (full ? (big > 12 ? 48 : 24) : big > 12 ? 28 : big > 3 ? 16 : 10)
      )
    }
    case "tube":
      return tube(
        geo.path,
        geo.r,
        geo.f ?? 0,
        geo.closed ?? false,
        full ? 12 : 6,
        full ? 7 : 4
      )
    case "lathe":
      return lathe(
        geo.pts.length > 6 && geo.pts.length < 40
          ? spline(geo.pts, full ? 3 : 2)
          : geo.pts,
        geo.n ?? (full ? 44 : 28)
      )
    case "prism":
      return prism(geo.pts, geo.d, geo.smooth ?? false)
    case "pad":
      return pad(geo.s, geo.r, geo.puff ?? 0, full ? 4 : geo.r <= 3.2 ? 1 : 2)
    case "ribbon":
      return shell(spline(geo.pts, full ? 5 : 3), geo.w, [0, 0], geo.th, 1)
    case "shell":
      return shell(
        spline(geo.pts, geo.pts.length > 9 ? (full ? 2 : 1) : full ? 5 : 3),
        geo.w,
        geo.bend,
        geo.th,
        full ? 16 : 8,
        geo.soft
      )
    case "leaves":
      return leaves(geo.style, geo.n, geo.s, geo.seed, full ? 5 : 3)
    case "foliage":
      return foliage(geo.list, full)
    case "wrap":
      return wrap(geo.path, geo.low, geo.high, geo.th, geo.lean ?? 0)
  }
}

export function placed(part: Part, detail: Detail): Solid {
  const s = solidOf(part.geo, detail)
  const m = part.rot ? rotationOf(part.rot) : null
  return {
    v: s.v.map((p) => add(m ? turn(m, p) : p, part.at)),
    f: s.f,
  }
}
