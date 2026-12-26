import type {
  Geo,
  Joint,
  Kind,
  LeafStyle,
  Mat,
  Model,
  Part,
  V2,
  V3,
} from "./types"
import { spline } from "./mesh"

export type Slots = Record<string, [color: string, kind: Kind]>

export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))

export const range = (n: number) =>
  Array.from({ length: Math.max(0, Math.round(n)) }, (_, i) => i)

export const spread = (n: number, from: number, to: number) =>
  n <= 1
    ? [(from + to) / 2]
    : range(n).map((i) => from + ((to - from) * i) / (n - 1))

const CAPS = /^[a-z]/
const title = (s: string) => s.replace(CAPS, (c) => c.toUpperCase())

const hexParts = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

export function shade(hex: string, k: number) {
  const mix = (v: number) =>
    k < 0 ? v * (1 + k) : v + (255 - v) * Math.min(1, k)
  return `#${hexParts(hex)
    .map((v) =>
      Math.round(clamp(mix(v), 0, 255))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}

export const luminance = (hex: string) => {
  const [r, g, b] = hexParts(hex)
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255
}

interface Opts {
  rot?: V3
  r?: number
}

export class Kit {
  parts: Part[] = []
  mats: Record<string, Mat> = {}
  joints: Record<string, Joint> = {}
  light: NonNullable<Model["light"]> = []
  surface: Model["surface"]
  seat: Model["seat"]
  private open: string | undefined
  private used = new Map<string, number>()
  private offset: V3 = [0, 0, 0]
  private yaw = 0
  private prefix = ""

  constructor(
    slots: Slots,
    readonly main: string
  ) {
    for (const [slot, [c, k]] of Object.entries(slots))
      this.mats[slot] = { c, k }
  }

  has(slot: string) {
    return Boolean(this.mats[slot])
  }

  slot(...names: string[]) {
    return names.find((n) => this.mats[n]) ?? names[names.length - 1]
  }

  define(slot: string, c: string, k: Kind) {
    this.mats[slot] ??= { c, k }
    return slot
  }

  derive(slot: string, from: string, by: number, k?: Kind) {
    const base = this.mats[from] ?? { c: "#cccccc", k: "paint" as Kind }
    this.mats[slot] ??= { c: shade(base.c, by), k: k ?? base.k }
    return slot
  }

  put(id: string, label: string, mat: string, geo: Geo, at: V3, rot?: V3) {
    const name = this.prefix + id
    const n = (this.used.get(name) ?? 0) + 1
    this.used.set(name, n)
    if (this.yaw)
      rot = [rot?.[0] ?? 0, (rot?.[1] ?? 0) + this.yaw, rot?.[2] ?? 0]
    const part: Part = {
      id: n > 1 ? `${name}-${n}` : name,
      label: title(label),
      geo,
      mat,
      at: this.world(at),
    }
    if (rot && rot.some((r) => Math.abs(r) > 1e-6)) part.rot = rot
    if (this.open) part.group = this.open
    this.parts.push(part)
    return part
  }

  box(
    id: string,
    label: string,
    mat: string,
    [w, h, d]: V3,
    [x, y, z]: V3,
    o: Opts = {}
  ) {
    if (w <= 0.02 || h <= 0.02 || d <= 0.02) return null
    return this.put(
      id,
      label,
      mat,
      o.r === undefined
        ? { t: "box", s: [w, h, d] }
        : { t: "box", s: [w, h, d], r: o.r },
      [x, y + h / 2, z],
      o.rot
    )
  }

  pad(
    id: string,
    label: string,
    mat: string,
    s: V3,
    [x, y, z]: V3,
    o: Opts & { puff?: number } = {}
  ) {
    if (s.some((v) => v <= 0.1)) return null
    return this.put(
      id,
      label,
      mat,
      {
        t: "pad",
        s,
        r: o.r ?? Math.min(s[1] * 0.45, 5),
        ...(o.puff ? { puff: o.puff } : {}),
      },
      [x, y + s[1] / 2, z],
      o.rot
    )
  }

  cyl(
    id: string,
    label: string,
    mat: string,
    r: number | [number, number],
    h: number,
    [x, y, z]: V3,
    o: Opts & { n?: number } = {}
  ) {
    const [a, b] = typeof r === "number" ? [r, r] : r
    return this.put(
      id,
      label,
      mat,
      { t: "cyl", r: a, r2: b, h, ...(o.n ? { n: o.n } : {}) },
      [x, y + h / 2, z],
      o.rot
    )
  }

  rod(id: string, label: string, mat: string, a: V3, b: V3, r: number) {
    return this.put(id, label, mat, { t: "tube", path: [a, b], r }, [0, 0, 0])
  }

  tube(
    id: string,
    label: string,
    mat: string,
    path: V3[],
    r: number,
    f = 0,
    closed = false
  ) {
    return this.put(
      id,
      label,
      mat,
      { t: "tube", path, r, f, closed },
      [0, 0, 0]
    )
  }

  beam(
    id: string,
    label: string,
    mat: string,
    a: V3,
    b: V3,
    w: number,
    d: number,
    r?: number
  ) {
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l = Math.hypot(dx, dy, dz)
    const pitch = (Math.acos(clamp(dy / (l || 1), -1, 1)) * 180) / Math.PI
    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI
    return this.put(
      id,
      label,
      mat,
      { t: "box", s: [w, l, d], ...(r === undefined ? {} : { r }) },
      [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      [pitch, pitch < 0.01 ? 0 : yaw, 0]
    )
  }

  lathe(
    id: string,
    label: string,
    mat: string,
    pts: V2[],
    at: V3,
    rot?: V3,
    n?: number
  ) {
    return this.put(
      id,
      label,
      mat,
      { t: "lathe", pts, ...(n ? { n } : {}) },
      at,
      rot
    )
  }

  prism(
    id: string,
    label: string,
    mat: string,
    pts: V2[],
    d: number,
    at: V3,
    rot?: V3,
    smooth = false
  ) {
    return this.put(id, label, mat, { t: "prism", pts, d, smooth }, at, rot)
  }

  ribbon(
    id: string,
    label: string,
    mat: string,
    pts: V2[],
    w: number | number[],
    th: number,
    at: V3 = [0, 0, 0],
    rot?: V3
  ) {
    return this.put(id, label, mat, { t: "ribbon", pts, w, th }, at, rot)
  }

  shell(
    id: string,
    label: string,
    mat: string,
    pts: V2[],
    w: number[],
    bend: number[],
    th: number,
    at: V3 = [0, 0, 0],
    rot?: V3
  ) {
    return this.put(id, label, mat, { t: "shell", pts, w, bend, th }, at, rot)
  }

  wrap(
    id: string,
    label: string,
    mat: string,
    path: V2[],
    low: (t: number) => number,
    high: (t: number) => number,
    th: number,
    lean = 0
  ) {
    const share = path.map((_, i) => i / (path.length - 1))
    return this.put(
      id,
      label,
      mat,
      {
        t: "wrap",
        path,
        low: share.map(low),
        high: share.map(high),
        th,
        lean,
      },
      [0, 0, 0]
    )
  }

  slab(
    id: string,
    label: string,
    mat: string,
    path: V2[],
    width: number,
    th: number,
    o: {
      ends?: [from: number, to: number]
      wrap?: [from: number, to: number]
      soft?: boolean
      rows?: number
    } = {}
  ) {
    const rows = o.rows ?? 12
    const dense = path.length > 2 ? spline(path, 8) : path
    const run = [0]
    for (let i = 1; i < dense.length; i++)
      run.push(
        run[i - 1] +
          Math.hypot(
            dense[i][0] - dense[i - 1][0],
            dense[i][1] - dense[i - 1][1]
          )
      )
    const total = run[run.length - 1] || 1
    const steps = range(rows + 1).map(
      (i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / rows)
    )
    const at = (s: number): V2 => {
      const want = s * total
      let i = 1
      while (i < run.length - 1 && run[i] < want) i++
      const t = (want - run[i - 1]) / (run[i] - run[i - 1] || 1)
      return [
        dense[i - 1][0] + (dense[i][0] - dense[i - 1][0]) * t,
        dense[i - 1][1] + (dense[i][1] - dense[i - 1][1]) * t,
      ]
    }
    const [from, to] = (o.ends ?? [0, 0]).map(
      (round) => 14 - 11.8 * clamp(round, 0, 1) ** 0.5
    )
    const [b0, b1] = o.wrap ?? [0, 0]
    return this.put(
      id,
      label,
      mat,
      {
        t: "shell",
        pts: steps.map(at),
        w: steps.map((s) => {
          const p = s < 0.5 ? from : to
          return width * (1 - Math.abs(2 * s - 1) ** p) ** (1 / p)
        }),
        bend: steps.map((s) => b0 + (b1 - b0) * s),
        th,
        ...(o.soft ? { soft: true } : {}),
      },
      [0, 0, 0]
    )
  }

  leaves(
    id: string,
    label: string,
    mat: string,
    style: LeafStyle,
    n: number,
    s: V3,
    [x, y, z]: V3,
    seed = 1
  ) {
    return this.put(id, label, mat, { t: "leaves", style, n, s, seed }, [
      x,
      y + s[1] / 2,
      z,
    ])
  }

  group<T>(id: string, joint: Joint | null, build: () => T): T {
    const outer = this.open
    const name = this.prefix + id
    this.open = name
    if (joint)
      this.joints[name] =
        joint.t === "hinge"
          ? { ...joint, pivot: this.world(joint.pivot) }
          : joint
    const out = build()
    this.open = outer
    return out
  }

  private world([x, y, z]: V3): V3 {
    const a = (this.yaw * Math.PI) / 180
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const [ox, oy, oz] = this.offset
    return [x * c + z * s + ox, y + oy, -x * s + z * c + oz]
  }

  within<T>(at: V3, prefix: string, build: () => T, yaw = 0): T {
    const [offset, name, turn] = [this.offset, this.prefix, this.yaw]
    this.offset = this.world(at)
    this.yaw = turn + yaw
    this.prefix = name + prefix
    const out = build()
    this.offset = offset
    this.yaw = turn
    this.prefix = name
    return out
  }

  model(size: V3): Model {
    return {
      size,
      parts: this.parts,
      mats: this.mats,
      joints: this.joints,
      main: this.main,
      ...(this.light.length ? { light: this.light } : {}),
      ...(this.surface ? { surface: this.surface } : {}),
      ...(this.seat ? { seat: this.seat } : {}),
    }
  }
}

export function roundedRect(w: number, d: number, r: number, n = 5): V2[] {
  const k = clamp(r, 0.01, Math.min(w, d) / 2)
  const out: V2[] = []
  for (const [cx, cy, from] of [
    [w / 2 - k, d / 2 - k, 0],
    [-w / 2 + k, d / 2 - k, 90],
    [-w / 2 + k, -d / 2 + k, 180],
    [w / 2 - k, -d / 2 + k, 270],
  ])
    for (let i = 0; i <= n; i++) {
      const a = ((from + (90 * i) / n) * Math.PI) / 180
      out.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k])
    }
  return out
}

export function horseshoe(x: number, front: number, back: number): V2[] {
  const r = Math.min(x, (front - back) * 0.72)
  const half: V2[] = [
    [-x, front],
    ...((front - back) * 0.28 > 4 ? [[-x, (front + back + r) / 2] as V2] : []),
    ...range(9).map((i): V2 => {
      const a = (i / 8) * (Math.PI / 2)
      return [-x + r - Math.cos(a) * r, back + r - Math.sin(a) * r]
    }),
  ]
  const other = half.map(([a, b]): V2 => [-a, b]).reverse()
  const gap = x - r
  return gap > 2 ? [...half, ...other] : [...half, ...other.slice(1)]
}

export function ellipse(w: number, d: number, n = 32): V2[] {
  return range(n).map((i) => {
    const a = (i / n) * Math.PI * 2
    return [(Math.cos(a) * w) / 2, (Math.sin(a) * d) / 2]
  })
}

export function pebble(w: number, d: number, n = 36, seed = 0.4): V2[] {
  const raw = range(n).map((i): V2 => {
    const a = (i / n) * Math.PI * 2
    const r =
      1 +
      0.1 * Math.sin(a * 2 + seed * 5) +
      0.07 * Math.sin(a * 3 + seed * 11) -
      0.04 * Math.cos(a)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  const xs = raw.map((p) => p[0])
  const ys = raw.map((p) => p[1])
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ]
  return raw.map(([x, y]) => [
    ((x - x0) / (x1 - x0) - 0.5) * w,
    ((y - y0) / (y1 - y0) - 0.5) * d,
  ])
}
