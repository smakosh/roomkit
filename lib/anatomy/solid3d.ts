import {
  cameraOf,
  convexHull,
  iso,
  oriented,
  pathOf,
  SHADES,
  type Flat,
  type Point3,
  type Projection,
  type SolidPaths,
} from "./iso-kit"

export type Axis = "x" | "y" | "z"
export type Mat3 = [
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

export interface Mesh {
  verts: Point3[]
  faces: number[][]
}

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export function rotation(axis: Axis, degrees: number): Mat3 {
  const a = (degrees * Math.PI) / 180
  const c = Math.cos(a)
  const s = Math.sin(a)
  if (axis === "x") return [1, 0, 0, 0, c, -s, 0, s, c]
  if (axis === "y") return [c, 0, s, 0, 1, 0, -s, 0, c]
  return [c, -s, 0, s, c, 0, 0, 0, 1]
}

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const out = new Array(9).fill(0) as Mat3
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      out[r * 3 + c] =
        a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]
  return out
}

export function apply(m: Mat3, [x, y, z]: Point3): Point3 {
  return [
    m[0] * x + m[1] * y + m[2] * z,
    m[3] * x + m[4] * y + m[5] * z,
    m[6] * x + m[7] * y + m[8] * z,
  ]
}

export const add = (a: Point3, b: Point3): Point3 => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
]
export const sub = (a: Point3, b: Point3): Point3 => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
]
export const scale = (a: Point3, k: number): Point3 => [
  a[0] * k,
  a[1] * k,
  a[2] * k,
]
const dot = (a: Point3, b: Point3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Point3, b: Point3): Point3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export function boxMesh(w: number, d: number, h: number): Mesh {
  const verts: Point3[] = []
  for (let i = 0; i < 8; i++)
    verts.push([
      (i & 1 ? 0.5 : -0.5) * w,
      (i & 2 ? 0.5 : -0.5) * d,
      (i & 4 ? 0.5 : -0.5) * h,
    ])
  return {
    verts,
    faces: [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
    ],
  }
}

export function prismMesh(
  radius: number,
  length: number,
  sides: number,
  axis: Axis,
  taper = 1
): Mesh {
  const local: Point3[] = []
  for (const [end, r] of [
    [-0.5, radius],
    [0.5, radius * taper],
  ] as const) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides
      local.push([Math.cos(a) * r, Math.sin(a) * r, end * length])
    }
  }
  const verts = local.map(([u, v, s]): Point3 =>
    axis === "z" ? [u, v, s] : axis === "x" ? [s, u, v] : [v, s, u]
  )
  const faces: number[][] = [
    Array.from({ length: sides }, (_, i) => i),
    Array.from({ length: sides }, (_, i) => sides + i),
  ]
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides
    faces.push([i, j, sides + j, sides + i])
  }
  return { verts, faces }
}

export interface Body {
  verts: Point3[]
  faces: number[][]
  normals: Point3[]
  offsets: number[]
  center: Point3
}

export function bodyOf(mesh: Mesh, rotate: Mat3, at: Point3): Body {
  const verts = mesh.verts.map((v) => add(apply(rotate, v), at))
  const normals: Point3[] = []
  const offsets: number[] = []
  for (const face of mesh.faces) {
    const [a, b, c] = face.map((i) => verts[i]!)
    let n = cross(sub(b!, a!), sub(c!, a!))
    const length = Math.hypot(...n) || 1
    n = scale(n, 1 / length)
    const mid = scale(
      face.reduce<Point3>((s, i) => add(s, verts[i]!), [0, 0, 0]),
      1 / face.length
    )
    if (dot(n, sub(mid, at)) < 0) n = scale(n, -1)
    normals.push(n)
    offsets.push(dot(n, a!))
  }
  return { verts, faces: mesh.faces, normals, offsets, center: at }
}

export function viewOf(projection: Projection): Point3 {
  const { sinA, cosA, sinE, cosE } = cameraOf(projection)
  return [cosA * cosE, sinA * cosE, sinE]
}

export function solidOfBody(body: Body, projection: Projection): SolidPaths {
  const view = viewOf(projection)
  const { sinA, cosA } = cameraOf(projection)
  const light: [number, number] = [-sinA, cosA]
  const flat = body.verts.map((v) => iso(v, projection))
  const visible = body.normals.map((n) => dot(n, view) > 1e-6)
  const isTop = body.normals.map((n) => n[2] > 0.72)
  const buckets: string[][] = Array.from({ length: SHADES }, () => [])
  const tops: string[] = []
  body.faces.forEach((face, f) => {
    if (!visible[f]) return
    const poly = oriented(face.map((i) => flat[i]!))
    const d = pathOf(poly, true)
    if (isTop[f]) return tops.push(d)
    const [nx, ny, nz] = body.normals[f]!
    const h = Math.hypot(nx, ny)
    const lit =
      h < 1e-6
        ? 0
        : ((nx * light[0] + ny * light[1]) / h + 1) / 2 - (nz < 0 ? 0.25 : 0)
    const shade = Math.min(SHADES - 1, Math.max(0, Math.floor(lit * SHADES)))
    buckets[shade]!.push(d)
  })
  const edges = new Map<string, number[]>()
  body.faces.forEach((face, f) => {
    face.forEach((a, k) => {
      const b = face[(k + 1) % face.length]!
      const key = a < b ? `${a}-${b}` : `${b}-${a}`
      const list = edges.get(key)
      if (list) list.push(f)
      else edges.set(key, [f])
    })
  })
  const outline: string[] = []
  const crease: string[] = []
  for (const [key, list] of edges) {
    if (list.length !== 2) continue
    const [f, g] = list as [number, number]
    const [a, b] = key.split("-").map(Number) as [number, number]
    const d = pathOf([flat[a]!, flat[b]!])
    if (visible[f] !== visible[g]) outline.push(d)
    else if (visible[f] && isTop[f] !== isTop[g]) crease.push(d)
  }
  return {
    fill: pathOf(convexHull(flat as Flat[]), true),
    outline: outline.join(""),
    crease: crease.join(""),
    top: tops.join(""),
    shades: buckets.map((list) => list.join("")),
  }
}

interface Outline {
  hull: Flat[]
  x0: number
  x1: number
  y0: number
  y1: number
}

function outlineOf(body: Body, projection: Projection): Outline {
  const hull = convexHull(body.verts.map((v) => iso(v, projection)))
  const xs = hull.map(([x]) => x)
  const ys = hull.map(([, y]) => y)
  return {
    hull,
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  }
}

function apart(a: Flat[], b: Flat[]) {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const [x0, y0] = poly[i]!
      const [x1, y1] = poly[(i + 1) % poly.length]!
      const nx = y0 - y1
      const ny = x1 - x0
      const length = Math.hypot(nx, ny)
      if (length < 1e-9) continue
      let minA = Infinity
      let maxA = -Infinity
      let minB = Infinity
      let maxB = -Infinity
      for (const [x, y] of a) {
        const p = (x * nx + y * ny) / length
        minA = Math.min(minA, p)
        maxA = Math.max(maxA, p)
      }
      for (const [x, y] of b) {
        const p = (x * nx + y * ny) / length
        minB = Math.min(minB, p)
        maxB = Math.max(maxB, p)
      }
      if (maxA <= minB + 0.3 || maxB <= minA + 0.3) return true
    }
  }
  return false
}

const EPS = 0.05

function separates(a: Body, b: Body, view: Point3) {
  for (let f = 0; f < a.normals.length; f++) {
    const n = a.normals[f]!
    const c = a.offsets[f]!
    if (b.verts.every((v) => dot(n, v) >= c - EPS)) {
      const facing = dot(n, view)
      if (Math.abs(facing) < 1e-4) continue
      return facing > 0 ? 1 : -1
    }
  }
  return 0
}

export function occlusions(bodies: Body[], projection: Projection) {
  const view = viewOf(projection)
  const outlines = bodies.map((b) => outlineOf(b, projection))
  const edges: [number, number][] = []
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const p = outlines[i]!
      const q = outlines[j]!
      if (p.x1 <= q.x0 || q.x1 <= p.x0 || p.y1 <= q.y0 || q.y1 <= p.y0) continue
      if (apart(p.hull, q.hull)) continue
      let sign = separates(bodies[i]!, bodies[j]!, view)
      if (!sign) sign = -separates(bodies[j]!, bodies[i]!, view)
      if (!sign)
        sign =
          dot(bodies[j]!.center, view) >= dot(bodies[i]!.center, view) ? 1 : -1
      edges.push(sign > 0 ? [i, j] : [j, i])
    }
  }
  return edges
}

export function paintOrder(bodies: Body[], projection: Projection): number[] {
  const view = viewOf(projection)
  const count = bodies.length
  const depth = bodies.map((b) => dot(b.center, view))
  const after: number[][] = Array.from({ length: count }, () => [])
  const blockers = new Array(count).fill(0)
  for (const [back, front] of occlusions(bodies, projection)) {
    after[back]!.push(front)
    blockers[front]++
  }
  const order: number[] = []
  const done = new Array(count).fill(false)
  while (order.length < count) {
    let pick = -1
    for (let i = 0; i < count; i++) {
      if (done[i] || blockers[i] > 0) continue
      if (pick < 0 || depth[i]! < depth[pick]!) pick = i
    }
    if (pick < 0) {
      for (let i = 0; i < count; i++) {
        if (done[i]) continue
        if (pick < 0 || depth[i]! < depth[pick]!) pick = i
      }
    }
    done[pick] = true
    order.push(pick)
    for (const next of after[pick]!) blockers[next]--
  }
  return order
}
