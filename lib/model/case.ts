import { clamp, range, spread, type Kit } from "./kit"
import type { V3 } from "./types"

export const FRONT_STYLES = [
  "flat",
  "frame",
  "bead",
  "rib",
  "louver",
  "cane",
  "glass",
  "mirror",
  "mesh",
] as const
export type FrontStyle = (typeof FRONT_STYLES)[number]

export const HANDLES = [
  "none",
  "knob",
  "bar",
  "long",
  "edge",
  "cutout",
  "cup",
  "ring",
] as const
export type Handle = (typeof HANDLES)[number]

export const CELLS = [
  "open",
  "drawer",
  "door",
  "doors",
  "glass",
  "slide",
  "flap",
  "basket",
  "box",
  "panel",
  "rail",
  "oven",
  "micro",
  "gap",
] as const
export type CellType = (typeof CELLS)[number]

export interface Cell {
  size: number
  type: CellType
  n?: number
  style?: FrontStyle
  handle?: Handle
  hinge?: "l" | "r"
  mat?: string
}

export const BASES = [
  "floor",
  "plinth",
  "legs",
  "feet",
  "frame",
  "casters",
  "bracket",
  "wall",
] as const
export type Base = (typeof BASES)[number]

export const LEG_SHAPES = ["square", "round", "tapered", "splayed"] as const
export type LegShape = (typeof LEG_SHAPES)[number]

export const CASE_EXTRAS = [
  "cornice",
  "basin",
  "basin-double",
  "bowl",
  "bowl-double",
  "bowl-rect",
  "bowl-rect-double",
  "rails",
  "wire",
  "desk",
  "cushion",
  "towel-rail",
  "push-bar",
  "brace",
  "mirror",
  "hob",
  "backsplash",
] as const
export type CaseExtra = (typeof CASE_EXTRAS)[number]

export interface CaseSpec {
  family: "case"
  frame?: "panel" | "posts" | "ladder"
  panel?: number
  base?: { type: Base; height: number; shape?: LegShape }
  top?: { overhang: number; thickness: number }
  posts?: number
  back?: boolean
  fronts?: "overlay" | "inset"
  split: "cols" | "rows"
  groups: { size: number; cells: Cell[] }[]
  extras?: CaseExtra[]
}

interface Rect {
  x0: number
  x1: number
  y0: number
  y1: number
  cell: Cell
  g: number
}

const CLOSED: CellType[] = [
  "drawer",
  "door",
  "doors",
  "glass",
  "slide",
  "flap",
  "panel",
  "oven",
  "micro",
]
const closed = (c: Cell) => CLOSED.includes(c.type)
const FRONT_T = 1.8

export function wheel(k: Kit, x: number, z: number, h: number, id = "caster") {
  const r = h * 0.4
  k.cyl(
    id,
    "Caster",
    k.define("caster", "#3b3b3d", "rubber"),
    r,
    Math.min(2.4, h * 0.4),
    [x, r - Math.min(1.2, h * 0.2), z],
    { rot: [0, 0, 90], n: 14 }
  )
  k.box(
    `${id}-fork`,
    "Caster fork",
    k.define("steel", "#b9bcbf", "metal"),
    [2.6, h * 0.45, 2],
    [x, h * 0.55, z]
  )
}

export function leg(
  k: Kit,
  mat: string,
  shape: LegShape,
  x: number,
  z: number,
  h: number,
  w: number,
  id = "leg",
  label = "Leg"
) {
  if (h <= 0.3) return
  if (shape === "square")
    return void k.box(id, label, mat, [w, h, w], [x, 0, z])
  if (shape === "round")
    return void k.cyl(id, label, mat, w / 2, h, [x, 0, z], { n: 16 })
  const lean = shape === "splayed" ? 9 : 0
  const out = Math.tan((lean * Math.PI) / 180) * h * 0.5
  k.cyl(
    id,
    label,
    mat,
    [w * 0.32, w * 0.55],
    h,
    [x + Math.sign(x) * out, 0, z + Math.sign(z) * out],
    lean
      ? { rot: [-Math.sign(z) * lean, 0, Math.sign(x) * lean], n: 14 }
      : { n: 14 }
  )
}

export function handleOn(
  k: Kit,
  type: Handle,
  [x0, x1, y0, y1]: [number, number, number, number],
  z: number,
  kind: "drawer" | "door" | "slide" | "flap",
  hinge: "l" | "r" = "l"
) {
  const w = x1 - x0
  const h = y1 - y0
  if (type === "none") return
  const mat = k.slot("handle", k.define("handle", "#8c8f92", "metal"))
  const upright = kind === "door" || kind === "slide"
  const inset = Math.min(5, w * 0.12)
  const hx = upright ? (hinge === "l" ? x1 - inset : x0 + inset) : (x0 + x1) / 2
  const hy =
    kind === "drawer"
      ? (y0 + y1) / 2
      : kind === "flap"
        ? y0 + Math.min(5, h * 0.2)
        : h > 110
          ? clamp(105, y0 + 12, y1 - 12)
          : y0 < 80
            ? y1 - Math.min(9, h * 0.25)
            : y0 + Math.min(9, h * 0.25)
  const spots =
    !upright && w > 78 && type !== "edge" && type !== "long"
      ? [x0 + w * 0.22, x1 - w * 0.22]
      : [hx]
  for (const x of spots) {
    if (type === "knob")
      k.lathe(
        "knob",
        "Knob",
        mat,
        [
          [0.55, 0],
          [0.6, 0.7],
          [1.25, 1.2],
          [1.45, 1.9],
          [1.1, 2.6],
          [0, 2.9],
        ],
        [x, hy, z],
        [90, 0, 0],
        12
      )
    if (type === "ring")
      k.tube(
        "ring",
        "Ring pull",
        mat,
        range(9).map((i): V3 => {
          const a = (i / 8) * Math.PI * 2
          return [x + Math.sin(a) * 1.7, hy - 1.6 + Math.cos(a) * 1.7, z + 0.6]
        }),
        0.28
      )
    if (type === "cup")
      k.pad("cup", "Cup handle", mat, [8.5, 3, 2.4], [x, hy - 1.5, z + 1], {
        r: 1.2,
      })
    if (type === "bar") {
      const l = clamp((upright ? h : w) * 0.34, 7, upright ? 32 : 26)
      const [a, b]: [V3, V3] = upright
        ? [
            [x, hy - l / 2, z + 2.2],
            [x, hy + l / 2, z + 2.2],
          ]
        : [
            [x - l / 2, hy, z + 2.2],
            [x + l / 2, hy, z + 2.2],
          ]
      k.rod("handle", "Handle", mat, a, b, 0.55)
      for (const p of [a, b]) {
        const pull = 0.86
        const q: V3 = [x + (p[0] - x) * pull, hy + (p[1] - hy) * pull, z + 2.2]
        k.rod("handle-post", "Handle post", mat, [q[0], q[1], z], q, 0.4)
      }
    }
    if (type === "long")
      k.box(
        "handle",
        "Handle",
        mat,
        upright ? [1.4, h * 0.94, 1.6] : [w * 0.96, 1.4, 1.6],
        upright
          ? [
              x + (hinge === "l" ? inset - 1 : 1 - inset),
              y0 + h * 0.03,
              z + 0.8,
            ]
          : [x, y1 - 1.8, z + 0.8]
      )
    if (type === "cutout") {
      const cut = k.define("gap", "#2b2a28", "rubber")
      if (upright)
        k.box("grip", "Grip", cut, [2.2, 9, 0.12], [x, hy - 4.5, z + 0.03])
      else
        k.box(
          "grip",
          "Grip",
          cut,
          [Math.min(12, w * 0.3), 2.2, 0.12],
          [x, y1 - 3.4, z + 0.03]
        )
    }
  }
}

export function frontPanel(
  k: Kit,
  id: string,
  label: string,
  mat: string,
  style: FrontStyle,
  [x0, x1, y0, y1]: [number, number, number, number],
  z: number,
  thickness = FRONT_T
) {
  const w = x1 - x0
  const h = y1 - y0
  const cx = (x0 + x1) / 2
  const zc = z - thickness / 2
  if (w < 1 || h < 1) return
  if (style === "flat" || style === "rib") {
    k.box(id, label, mat, [w, h, thickness], [cx, y0, zc])
    if (style === "rib") {
      const step = clamp(w / Math.round(w / 3.2), 2.2, 6)
      const n = Math.floor(w / step)
      for (const x of spread(n, x0 + step / 2, x1 - step / 2))
        k.box(
          "rib",
          "Rib",
          mat,
          [step * 0.62, h - 0.6, 0.9],
          [x, y0 + 0.3, z + 0.4]
        )
    }
    return
  }
  if (style === "mirror") {
    k.box(id, label, mat, [w, h, thickness - 0.4], [cx, y0, zc - 0.2])
    k.box(
      "mirror",
      "Mirror",
      k.define("mirror", "#c9d6da", "mirror"),
      [w - 1.2, h - 1.2, 0.4],
      [cx, y0 + 0.6, z - 0.2]
    )
    return
  }
  const s = clamp(Math.min(w, h) * 0.17, 2.4, style === "glass" ? 4.5 : 7)
  if (h < s * 2.6) {
    k.box(id, label, mat, [w, h, thickness], [cx, y0, zc])
    return
  }
  const rail = (name: string, size: V3, at: V3) =>
    k.box(`${id}-${name}`, `${label} ${name}`, mat, size, at)
  rail("stile", [s, h, thickness], [x0 + s / 2, y0, zc])
  rail("stile", [s, h, thickness], [x1 - s / 2, y0, zc])
  rail("rail", [w - s * 2, s, thickness], [cx, y0, zc])
  rail("rail", [w - s * 2, s, thickness], [cx, y1 - s, zc])
  const [iw, ih] = [w - s * 2, h - s * 2]
  const back = zc - 0.35
  if (style === "glass") {
    k.box(
      `${id}-pane`,
      `${label} glass`,
      k.define("glass", "#cfe0e2", "glass"),
      [iw, ih, 0.4],
      [cx, y0 + s, zc]
    )
    return
  }
  if (style === "cane" || style === "mesh") {
    k.box(
      `${id}-pane`,
      `${label} ${style}`,
      style === "cane"
        ? k.define("cane", "#d9b98a", "weave")
        : k.define("mesh", "#9b9da0", "weave"),
      [iw, ih, 0.5],
      [cx, y0 + s, back]
    )
    return
  }
  if (style === "bead") {
    const n = Math.max(2, Math.round(iw / 6.5))
    const bw = iw / n
    for (const i of range(n))
      k.box(
        `${id}-board`,
        `${label} board`,
        mat,
        [bw - 0.25, ih, thickness * 0.55],
        [x0 + s + bw * (i + 0.5), y0 + s, back]
      )
    return
  }
  if (style === "louver") {
    const n = Math.max(3, Math.round(ih / 4))
    for (const y of spread(n, y0 + s + 2, y1 - s - 2))
      k.box(
        `${id}-louver`,
        `${label} louver`,
        mat,
        [iw, 3.4, 0.7],
        [cx, y - 1.7, zc],
        { rot: [32, 0, 0] }
      )
    return
  }
  k.box(
    `${id}-panel`,
    `${label} panel`,
    mat,
    [iw, ih, thickness * 0.5],
    [cx, y0 + s, back]
  )
}

function layout(
  s: CaseSpec,
  [x0, x1, y0, y1]: [number, number, number, number]
): Rect[] {
  const out: Rect[] = []
  const total = s.groups.reduce((a, g) => a + Math.max(0.05, g.size), 0)
  let at = 0
  s.groups.forEach((group, g) => {
    const share = Math.max(0.05, group.size) / total
    const sum = group.cells.reduce((a, c) => a + Math.max(0.05, c.size), 0)
    let inner = 0
    for (const cell of group.cells) {
      const part = Math.max(0.05, cell.size) / sum
      out.push(
        s.split === "cols"
          ? {
              x0: x0 + (x1 - x0) * at,
              x1: x0 + (x1 - x0) * (at + share),
              y0: y1 - (y1 - y0) * (inner + part),
              y1: y1 - (y1 - y0) * inner,
              cell,
              g,
            }
          : {
              x0: x0 + (x1 - x0) * inner,
              x1: x0 + (x1 - x0) * (inner + part),
              y0: y1 - (y1 - y0) * (at + share),
              y1: y1 - (y1 - y0) * at,
              cell,
              g,
            }
      )
      inner += part
    }
    at += share
  })
  return out
}

type Span = [number, number]

function merge(spans: Span[]): Span[] {
  const out: Span[] = []
  for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1]
    if (last && a <= last[1] + 0.4) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

const near = (list: number[], v: number) =>
  list.find((x) => Math.abs(x - v) < 0.4)

export interface BuildOptions {
  interior: boolean
}

function wireShelf(k: Kit, mat: string, [a, b]: Span, y: number, [c, d]: Span) {
  k.tube(
    "wire-frame",
    "Shelf frame",
    mat,
    [
      [a, y, d],
      [b, y, d],
      [b, y, c],
      [a, y, c],
    ],
    0.5,
    0,
    true
  )
  for (const x of spread(
    clamp(Math.round((b - a) / 5), 4, 26),
    a + 2.5,
    b - 2.5
  ))
    k.rod("wire", "Shelf wire", mat, [x, y, c], [x, y, d], 0.2)
}

const KALLAX_D = 39

function workstation(k: Kit, s: CaseSpec, [W, D, H]: V3, o: BuildOptions) {
  const run = D - KALLAX_D
  const count = (v: number) => clamp(Math.round((v - 3.8) / 36.5), 1, 5)
  const groups = range(count(H)).map(() => ({
    size: 1,
    cells: range(count(W)).map((): Cell => ({ size: 1, type: "open", n: 0 })),
  }))
  const extras = (s.extras ?? []).filter((x) => x !== "desk")
  k.within([0, 0, (KALLAX_D - D) / 2], "", () =>
    buildCase(k, { ...s, extras, split: "rows", groups }, [W, KALLAX_D, H], o)
  )
  const [wide, high] = [60, 73]
  const x = W > 100 ? -W * 0.16 : 0
  k.box(
    "desktop",
    "Desk top",
    k.slot("desktop", "top", "body"),
    [wide, 3.4, run + 1],
    [x, high - 3.4, D / 2 - run / 2 - 0.5]
  )
  for (const side of [-1, 1])
    k.rod(
      "desk-leg",
      "Desk leg",
      k.slot("legs", "body"),
      [x + side * (wide / 2 - 6), 0, D / 2 - 6],
      [x + side * (wide / 2 - 6), high - 3, D / 2 - 6],
      2.1
    )
  k.surface = { y: high, w: wide, d: run, z: D / 2 - run / 2 }
}

export function buildCase(k: Kit, s: CaseSpec, size: V3, o: BuildOptions) {
  if (s.extras?.includes("desk") && size[1] > KALLAX_D + 40)
    return workstation(k, s, size, o)
  const [W, D] = size
  const extras = new Set(s.extras ?? [])
  const H = size[2] - ([...extras].some((x) => /^bowl/.test(x)) ? 12 : 0)
  const frame = s.frame ?? "panel"
  const open = frame !== "panel"
  const t = clamp(s.panel ?? 1.8, 0.6, 7)
  const base = s.base ?? { type: "floor" as const, height: 0 }
  const lift =
    base.type === "floor" || base.type === "wall"
      ? 0
      : clamp(base.height, 1, H * 0.6)
  const cushion = extras.has("cushion") ? clamp(H * 0.12, 3, 7) : 0
  const basin = extras.has("basin") || extras.has("basin-double")
  const slabbed = extras.has("bowl-rect") || extras.has("bowl-rect-double")
  const vessel = slabbed || extras.has("bowl") || extras.has("bowl-double")
  const railed = open && (extras.has("rails") || extras.has("push-bar"))
  const topT = s.top
    ? clamp(s.top.thickness, 0.8, basin ? 14 : 8)
    : basin
      ? 6
      : 0
  const over = s.top ? clamp(s.top.overhang, 0, 6) : 0
  const crown = extras.has("cornice") ? 4 : 0
  const body = k.slot("body")
  const topMat = k.slot("top", "body")
  const w = W - over * 2 - (crown ? 3 : 0)
  const zb = -D / 2
  const zf = D / 2 - over - (crown ? 1.5 : 0)
  const y1 = H - topT - cushion - crown
  const post = clamp(s.posts ?? (open ? 3.4 : 0), 0, 9)
  const x0 = -w / 2
  const x1 = w / 2
  const inX: Span =
    post && !open ? [x0 + post - 0.4, x1 - post + 0.4] : [x0, x1]
  const cells = layout(s, [inX[0], inX[1], lift, y1])
  const solid = cells.filter((r) => r.cell.type !== "gap")
  const inset = (s.fronts ?? "overlay") === "inset" || open || post > 0
  const anyFront = solid.some((r) => closed(r.cell))
  const zc = anyFront && !inset ? zf - FRONT_T - 0.15 : zf
  const depth = zc - zb
  const cz = (zc + zb) / 2
  const cols = s.split === "cols"

  if (base.type === "plinth")
    k.box(
      "plinth",
      "Plinth",
      k.slot("base", "body"),
      [w - 2, lift, depth - 4],
      [0, 0, cz - 1.5]
    )
  if (["legs", "feet", "bracket"].includes(base.type) && !post) {
    const mat = k.slot("legs", "body")
    const shape = base.shape ?? (base.type === "legs" ? "round" : "square")
    const lw =
      base.type === "bracket"
        ? 7
        : clamp(shape === "tapered" || shape === "splayed" ? 5 : 4, 2.5, 6)
    const edge = base.type === "bracket" ? lw / 2 : lw / 2 + 2.5
    const xs =
      w > 135 && base.type !== "bracket"
        ? [x0 + edge, 0, x1 - edge]
        : [x0 + edge, x1 - edge]
    for (const x of xs)
      for (const z of [zb + edge, zf - edge]) leg(k, mat, shape, x, z, lift, lw)
    if (base.type === "bracket")
      k.box(
        "apron",
        "Front apron",
        mat,
        [w - lw * 2, lift * 0.45, 2],
        [0, lift * 0.55, zf - 1.4]
      )
  }
  if (base.type === "frame") {
    const mat = k.slot("legs", k.define("legs", "#2f3133", "metal"))
    const b = 2.2
    for (const x of [x0 + b / 2, x1 - b / 2])
      for (const z of [zb + b / 2, zf - b / 2])
        k.box("frame-leg", "Frame leg", mat, [b, lift - b, b], [x, 0, z])
    for (const z of [zb + b / 2, zf - b / 2])
      k.box("frame-rail", "Frame rail", mat, [w, b, b], [0, lift - b, z])
    for (const x of [x0 + b / 2, x1 - b / 2])
      k.box(
        "frame-side",
        "Frame side rail",
        mat,
        [b, b, zf - zb - b * 2],
        [x, lift - b, (zf + zb) / 2]
      )
  }
  const casterH = base.type === "casters" ? Math.min(lift, open ? 9 : lift) : 0
  if (casterH)
    for (const x of [x0 + 3.5, x1 - 3.5])
      for (const z of [zb + 3.5, zf - 3.5]) wheel(k, x, z, casterH)

  const verticals = new Map<number, { span: Span; side: -1 | 0 | 1 }[]>()
  const xsAll: number[] = []
  for (const r of solid)
    for (const x of [r.x0, r.x1])
      if (near(xsAll, x) === undefined) xsAll.push(x)
  for (const x of xsAll) {
    const right = solid.filter((r) => Math.abs(r.x0 - x) < 0.4)
    const left = solid.filter((r) => Math.abs(r.x1 - x) < 0.4)
    const outer =
      Math.abs(x - inX[0]) < 0.4 || Math.abs(x - inX[1]) < 0.4 || cols
    const spans = outer
      ? merge([...right, ...left].map((r): Span => [r.y0, r.y1]))
      : [
          ...new Map(
            [...right, ...left].map((r) => [
              `${r.y0.toFixed(1)}`,
              [r.y0, r.y1] as Span,
            ])
          ).values(),
        ]
    verticals.set(
      x,
      spans.map((span) => {
        const hit = (list: Rect[]) =>
          list.some((r) => r.y0 < span[1] - 0.5 && r.y1 > span[0] + 0.5)
        return {
          span,
          side: hit(right) && hit(left) ? 0 : hit(right) ? 1 : -1,
        }
      })
    )
  }

  const back = s.back ?? !open
  const backT = back ? 0.5 : 0
  if (open) {
    const mat = k.slot("frame", "legs", "body")
    const floorY = casterH
    const stop = topT ? y1 : H - cushion
    for (const [x, list] of verticals) {
      const reach = list.some((l) => l.span[0] <= lift + 1)
      const edge = Math.abs(x - inX[0]) < 0.4 || Math.abs(x - inX[1]) < 0.4
      const topY = railed && edge ? y1 : Math.max(...list.map((l) => l.span[1]))
      const side = list[0].side
      const px = x + side * (post / 2)
      const yTop = topY > y1 - 1 ? stop : topY
      const yBase = reach ? floorY : Math.min(...list.map((l) => l.span[0]))
      for (const z of [zb + post / 2, zf - post / 2])
        k.box("post", "Post", mat, [post, yTop - yBase, post], [px, yBase, z])
      if (frame === "ladder") {
        const n = Math.max(2, Math.round((yTop - yBase) / 34))
        for (const y of spread(n, yBase + 6, yTop - 6))
          k.box(
            "rung",
            "Side rung",
            mat,
            [post * 0.55, post * 1.2, depth - post * 2],
            [px, y - post * 0.6, cz]
          )
      }
    }
    if (extras.has("brace")) {
      const z = zb + post / 2
      const mat2 = k.define("steel", "#b9bcbf", "metal")
      k.rod(
        "brace",
        "Cross brace",
        mat2,
        [x0 + post, lift + 4, z],
        [x1 - post, y1 - 6, z],
        0.45
      )
      k.rod(
        "brace",
        "Cross brace",
        mat2,
        [x1 - post, lift + 4, z],
        [x0 + post, y1 - 6, z],
        0.45
      )
    }
  } else {
    if (post) {
      const mat = k.slot("legs", "body")
      for (const x of [x0 + post / 2, x1 - post / 2])
        for (const z of [zb + post / 2, zf - post / 2])
          k.box("post", "Corner post", mat, [post, y1, post], [x, 0, z])
      k.box(
        "bottom-rail",
        "Bottom rail",
        body,
        [w - post * 2, 3.4, 2.2],
        [0, lift - 0.6, zf - 1.6]
      )
    }
    for (const [x, list] of verticals)
      for (const { span, side } of list) {
        const outerSide =
          Math.abs(x - inX[0]) < 0.4
            ? "left"
            : Math.abs(x - inX[1]) < 0.4
              ? "right"
              : ""
        const px =
          post && outerSide
            ? outerSide === "left"
              ? x0 + 1.2
              : x1 - 1.2
            : x + side * (t / 2)
        const thick = side === 0 ? t : t
        k.box(
          outerSide ? `side-${outerSide}` : "divider",
          outerSide ? `${outerSide} side panel` : "Divider",
          body,
          [
            post && outerSide ? 1.6 : thick,
            span[1] - span[0],
            post && outerSide ? depth - post * 1.6 : depth,
          ],
          [px, span[0], cz]
        )
      }
  }

  const half = (x: number, dir: 1 | -1) => {
    const list = verticals.get(near([...verticals.keys()], x) ?? x)
    if (!list?.length) return 0
    if (open) return list[0].side === 0 ? post / 2 : post
    if (post && (Math.abs(x - inX[0]) < 0.4 || Math.abs(x - inX[1]) < 0.4))
      return 0.2
    return list[0].side === 0 ? t / 2 : dir === list[0].side ? t : 0
  }

  const shelfT = clamp(open ? Math.min(t, 2.6) : t, 0.6, 5)
  const shelfMat = k.slot("shelf", "body")
  const levels = new Map<string, { x0: number; x1: number; y: number }>()
  for (const r of solid) {
    const above = solid.find(
      (q) =>
        q !== r &&
        Math.abs(q.y0 - r.y1) < 0.4 &&
        q.x0 < r.x1 - 0.4 &&
        q.x1 > r.x0 + 0.4
    )
    const hidden = (q?: Rect) =>
      q && closed(q.cell) && closed(r.cell) && !inset && !o.interior
    if (
      !hidden(above) &&
      !(
        above &&
        r.cell.type === "drawer" &&
        above.cell.type === "drawer" &&
        !inset
      )
    )
      levels.set(`${r.x0.toFixed(1)}|${r.y1.toFixed(1)}`, {
        x0: r.x0,
        x1: r.x1,
        y: r.y1,
      })
    const below = solid.some(
      (q) =>
        q !== r &&
        Math.abs(q.y1 - r.y0) < 0.4 &&
        q.x0 < r.x1 - 0.4 &&
        q.x1 > r.x0 + 0.4
    )
    if (!below)
      levels.set(`${r.x0.toFixed(1)}|${r.y0.toFixed(1)}`, {
        x0: r.x0,
        x1: r.x1,
        y: r.y0,
      })
  }
  const rows = new Map<number, { x0: number; x1: number }[]>()
  for (const l of levels.values()) {
    const y = near([...rows.keys()], l.y) ?? l.y
    rows.set(y, [...(rows.get(y) ?? []), l])
  }
  for (const [y, spans] of [...rows].sort((a, b) => a[0] - b[0])) {
    const boards = cols
      ? spans.map((q): Span => [q.x0, q.x1])
      : merge(spans.map((q): Span => [q.x0, q.x1]))
    for (const [a, b] of boards) {
      const lowest = Math.abs(y - lift) < 0.5
      const highest = Math.abs(y - y1) < 0.5
      if (highest && open && topT) continue
      const [l, r] = [a + half(a, 1), b - half(b, -1)]
      const yy = lowest ? y : highest ? y - shelfT : y - shelfT / 2
      if (open && extras.has("wire")) {
        wireShelf(k, shelfMat, [a, b], yy + 1, [zb + 0.6, zf - 0.6])
        continue
      }
      k.box(
        lowest ? "bottom" : highest ? "top-panel" : "fixed-shelf",
        lowest ? "Bottom panel" : highest ? "Top panel" : "Fixed shelf",
        lowest || highest ? (open ? shelfMat : body) : shelfMat,
        [
          r - l + (open ? post * 1.2 : 0),
          shelfT,
          open ? depth - (post > 2.6 ? 0.6 : 0) : depth - backT,
        ],
        [(l + r) / 2, yy, cz + backT / 2]
      )
    }
  }

  if (extras.has("rails") && open) {
    const mat = k.slot("frame", "legs", "body")
    const [a, b] = [x0 + post / 2, x1 - post / 2]
    const [c, d] = [zb + post / 2, zf - post / 2]
    const high = clamp((y1 - lift) * 0.12, 5, 10)
    const levelsOf = [...rows.keys()].map((y) => y + high)
    for (const y of [...levelsOf.filter((v) => v < H - 3), H - 0.8])
      k.tube(
        "guard-rail",
        "Guard rail",
        mat,
        [
          [a, y, d],
          [b, y, d],
          [b, y, c],
          [a, y, c],
        ],
        clamp(post * 0.32, 0.4, 0.9),
        0,
        true
      )
  }

  if (back && !open) {
    const units = cols
      ? s.groups.map((_, g) => solid.filter((r) => r.g === g))
      : [solid]
    for (const unit of units) {
      if (!unit.length) continue
      const ys = merge(unit.map((r): Span => [r.y0, r.y1]))
      for (const [a, b] of ys) {
        const list = unit.filter((r) => r.y0 >= a - 0.5 && r.y1 <= b + 0.5)
        const l = Math.min(...list.map((r) => r.x0))
        const r = Math.max(...list.map((q) => q.x1))
        k.box(
          "back",
          "Back panel",
          k.slot("back", k.derive("back", "body", -0.04)),
          [r - l - 0.4, b - a - 0.4, 0.5],
          [(l + r) / 2, a + 0.2, zb + 0.25]
        )
      }
    }
  }

  let doors = 0
  let drawers = 0
  const slides = solid.filter((r) => r.cell.type === "slide")
  for (const r of solid) {
    const c = r.cell
    const n = Math.max(0, Math.round(c.n ?? 0))
    const xl = r.x0 + half(r.x0, 1)
    const xr = r.x1 - half(r.x1, -1)
    const yl = r.y0 + (Math.abs(r.y0 - lift) < 0.5 ? shelfT : shelfT / 2)
    const yr = r.y1 - (Math.abs(r.y1 - y1) < 0.5 ? shelfT : shelfT / 2)
    const cw = xr - xl
    const inside = (count: number) => {
      for (const y of spread(count + 2, yl, yr).slice(1, -1))
        if (open && extras.has("wire"))
          wireShelf(k, shelfMat, [xl, xr], y, [zb + 0.6, zf - 0.6])
        else
          k.box(
            "shelf",
            "Adjustable shelf",
            shelfMat,
            [cw - 0.3, Math.min(shelfT, 2), depth - backT - (open ? 0 : 2)],
            [(xl + xr) / 2, y - shelfT / 2, cz - (open ? 0 : 0.6)]
          )
    }
    const mat = k.slot(c.mat ?? "front", "front", "body")
    const g = 0.18
    const area: [number, number, number, number] = inset
      ? [xl + 0.25, xr - 0.25, yl + 0.25, yr - 0.25]
      : [r.x0 + g, r.x1 - g, r.y0 + g, r.y1 - g]
    const z = inset ? zf - 0.3 : zf
    const style = c.style ?? "flat"
    const handle = c.handle ?? "none"

    if (c.type === "open") {
      inside(n)
      continue
    }
    if (c.type === "rail") {
      k.rod(
        "rail",
        "Clothes rail",
        k.define("steel", "#b9bcbf", "metal"),
        [xl, yr - 6, cz],
        [xr, yr - 6, cz],
        1.2
      )
      inside(n)
      continue
    }
    if (c.type === "drawer") {
      const count = Math.max(1, n)
      const each = (area[3] - area[2]) / count
      for (const i of range(count)) {
        const top = area[3] - i * each
        const rect: [number, number, number, number] = [
          area[0],
          area[1],
          top - each + (i < count - 1 ? g * 1.4 : 0),
          top,
        ]
        const id = `drawer-${++drawers}`
        k.group(id, { t: "slide", by: [0, 0, depth * 0.55] }, () => {
          frontPanel(k, "drawer-front", "Drawer front", mat, style, rect, z)
          if (handle === "edge") {
            k.box(
              "drawer-gap",
              "Finger gap",
              k.define("gap", "#2b2a28", "rubber"),
              [rect[1] - rect[0] - 0.4, 1.1, 0.12],
              [(rect[0] + rect[1]) / 2, rect[3] - 1.2, z + 0.02]
            )
          } else handleOn(k, handle, rect, z, "drawer")
          if (!o.interior) return
          const dw = Math.min(cw, rect[1] - rect[0]) - 2.6
          const dh = Math.max(3, (rect[3] - rect[2]) * 0.62)
          const dl = depth - 5
          const dz = z - FRONT_T - dl / 2
          const mx = (rect[0] + rect[1]) / 2
          const inner = k.slot("inside", k.define("inside", "#efece6", "paint"))
          for (const x of [mx - dw / 2, mx + dw / 2])
            k.box(
              "drawer-side",
              "Drawer side",
              inner,
              [1.2, dh, dl],
              [x, rect[2] + 1.6, dz]
            )
          k.box(
            "drawer-back",
            "Drawer back",
            inner,
            [dw, dh, 1.2],
            [mx, rect[2] + 1.6, dz - dl / 2 + 0.6]
          )
          k.box(
            "drawer-base",
            "Drawer bottom",
            inner,
            [dw, 0.4, dl],
            [mx, rect[2] + 1.6, dz]
          )
        })
      }
      continue
    }
    if (c.type === "door" || c.type === "doors" || c.type === "glass") {
      const pair =
        c.type === "doors" || (c.type === "glass" && area[1] - area[0] > 62)
      const look: FrontStyle = c.type === "glass" ? "glass" : style
      if (o.interior || look === "glass" || look === "mesh")
        inside(n || (yr - yl > 60 && look !== "flat" ? 1 : n))
      if (o.interior && !n && yr - yl > 120)
        k.rod(
          "rail",
          "Clothes rail",
          k.define("steel", "#b9bcbf", "metal"),
          [xl, yr - 8, cz],
          [xr, yr - 8, cz],
          1.2
        )
      const leaves: [number, number, "l" | "r"][] = pair
        ? [
            [area[0], (area[0] + area[1]) / 2 - g, "l"],
            [(area[0] + area[1]) / 2 + g, area[1], "r"],
          ]
        : [[area[0], area[1], c.hinge ?? "l"]]
      for (const [a, b, side] of leaves) {
        const id = `door-${++doors}`
        k.group(
          id,
          {
            t: "hinge",
            axis: "y",
            pivot: [side === "l" ? a : b, 0, z - FRONT_T],
            angle: side === "l" ? -100 : 100,
          },
          () => {
            frontPanel(
              k,
              "door",
              "Door",
              mat,
              look,
              [a, b, area[2], area[3]],
              z
            )
            handleOn(k, handle, [a, b, area[2], area[3]], z, "door", side)
          }
        )
      }
      continue
    }
    if (c.type === "slide") {
      if (o.interior || style === "glass") inside(n > 3 ? 2 : 1)
      const wide = slides.length > 1
      const index = slides.indexOf(r)
      const count = wide ? 1 : clamp(n || 2, 2, 4)
      const step = (area[1] - area[0]) / count
      for (const i of range(count)) {
        const lane = (wide ? index : i) % 2
        const rect: [number, number, number, number] = [
          area[0] + i * step - (i ? 1.5 : 0),
          area[0] + (i + 1) * step + (i < count - 1 ? 1.5 : 0),
          area[2],
          area[3],
        ]
        const id = `door-${++doors}`
        k.group(
          id,
          {
            t: "slide",
            by: [(i < count / 2 ? 1 : -1) * step * 0.92, 0, 0],
          },
          () => {
            frontPanel(
              k,
              "sliding-door",
              "Sliding door",
              mat,
              style,
              rect,
              z - lane * 2.1,
              1.6
            )
            handleOn(
              k,
              handle === "none" ? "none" : handle,
              rect,
              z - lane * 2.1,
              "slide",
              i ? "r" : "l"
            )
          }
        )
      }
      k.box(
        "slide-rail",
        "Sliding rail",
        k.slot("rail", k.define("rail", "#a9acae", "metal")),
        [area[1] - area[0], 1.2, 4],
        [(area[0] + area[1]) / 2, area[3] - 0.2, z - 1.8]
      )
      continue
    }
    if (c.type === "flap") {
      k.group(
        `door-${++doors}`,
        {
          t: "hinge",
          axis: "x",
          pivot: [0, area[3], z - FRONT_T],
          angle: -80,
        },
        () => {
          frontPanel(k, "flap", "Flap door", mat, style, area, z)
          handleOn(k, handle, area, z, "flap")
        }
      )
      continue
    }
    if (c.type === "panel") {
      frontPanel(k, "panel", "Front panel", mat, style, area, z)
      continue
    }
    if (c.type === "oven" || c.type === "micro") {
      const dark = k.define("oven", "#26282a", "screen")
      const steel = k.define("steel", "#b9bcbf", "metal")
      k.box(
        c.type,
        c.type === "oven" ? "Oven" : "Microwave",
        steel,
        [area[1] - area[0], area[3] - area[2], 3],
        [(area[0] + area[1]) / 2, area[2], z - 1.5]
      )
      k.box(
        `${c.type}-glass`,
        "Oven glass",
        dark,
        [area[1] - area[0] - 5, (area[3] - area[2]) * 0.62, 0.5],
        [(area[0] + area[1]) / 2, area[2] + 4, z + 0.2]
      )
      k.rod(
        `${c.type}-handle`,
        "Oven handle",
        steel,
        [area[0] + 5, area[2] + (area[3] - area[2]) * 0.8, z + 3],
        [area[1] - 5, area[2] + (area[3] - area[2]) * 0.8, z + 3],
        0.7
      )
      continue
    }
    if (c.type === "basket" || c.type === "box") {
      const count = Math.max(1, n)
      const each = (yr - yl) / count
      const slot =
        c.type === "basket"
          ? k.slot(c.mat ?? "basket", k.define("basket", "#d9cbb4", "weave"))
          : k.slot(c.mat ?? "box", k.define("box", "#e8e6e1", "fabric"))
      for (const i of range(count)) {
        const bottom = yl + i * each + 0.6
        const bh = each * (c.type === "basket" ? 0.72 : 0.92)
        const bw = cw - 1.6
        const bd = depth - 3
        const id = `drawer-${++drawers}`
        k.group(id, { t: "slide", by: [0, 0, depth * 0.5] }, () => {
          const zz = zf - 1 - bd / 2
          const mx = (xl + xr) / 2
          k.box(
            `${c.type}-front`,
            `${c.type} front`,
            slot,
            [bw, bh, 1],
            [mx, bottom, zz + bd / 2 - 0.5]
          )
          k.box(
            `${c.type}-back`,
            `${c.type} back`,
            slot,
            [bw, bh, 1],
            [mx, bottom, zz - bd / 2 + 0.5]
          )
          for (const x of [mx - bw / 2 + 0.5, mx + bw / 2 - 0.5])
            k.box(
              `${c.type}-side`,
              `${c.type} side`,
              slot,
              [1, bh, bd - 2],
              [x, bottom, zz]
            )
          k.box(
            `${c.type}-base`,
            `${c.type} bottom`,
            slot,
            [bw - 2, 0.6, bd - 2],
            [mx, bottom, zz]
          )
          if (c.type === "basket")
            k.box(
              "basket-rim",
              "Basket rim",
              slot,
              [bw + 1, 1.4, 1.6],
              [mx, bottom + bh - 1.4, zz + bd / 2]
            )
          else
            k.box(
              "grip",
              "Grip",
              k.define("gap", "#2b2a28", "rubber"),
              [Math.min(9, bw * 0.3), 2.2, 0.12],
              [mx, bottom + bh * 0.72, zz + bd / 2 + 0.03]
            )
        })
      }
    }
  }

  const topY = H - topT - cushion
  if (topT && !basin && !vessel)
    k.box("top", "Top panel", topMat, [W, topT, D], [0, topY, 0])
  if (crown) {
    k.box("cornice", "Cornice", body, [W, crown, D], [0, H - crown, 0])
  }
  if (basin || vessel) {
    const two = [...extras].some((x) => x.endsWith("-double"))
    const sinkMat = k.slot("sink", k.define("sink", "#f7f7f5", "ceramic"))
    const centres = two ? [-W / 4, W / 4] : [0]
    if (basin) {
      const bw = Math.min(two ? W / 2 - 10 : W - 12, 58)
      const bd = D * 0.6
      const zz = D * 0.05
      const front = D / 2 - (zz + bd / 2)
      const rear = D - front - bd
      const slab = (id: string, s: V3, at: V3) =>
        k.box(id, "Washbasin", sinkMat, s, at)
      slab("sink-front", [W, topT, front], [0, topY, D / 2 - front / 2])
      slab("sink-rear", [W, topT, rear], [0, topY, -D / 2 + rear / 2])
      const edges = [
        -W / 2,
        ...centres.flatMap((c) => [c - bw / 2, c + bw / 2]),
        W / 2,
      ]
      for (let i = 0; i < edges.length; i += 2)
        slab(
          "sink-side",
          [edges[i + 1] - edges[i], topT, bd],
          [(edges[i] + edges[i + 1]) / 2, topY, zz]
        )
      for (const c of centres)
        k.box(
          "sink-bowl",
          "Basin",
          k.derive("bowl", "sink", -0.08),
          [bw, 0.6, bd],
          [c, topY + Math.max(0.3, topT * 0.12), zz]
        )
    } else {
      if (topT) k.box("top", "Countertop", topMat, [W, topT, D], [0, topY, 0])
      for (const c of centres) {
        if (slabbed) {
          const bw = Math.min(two ? W * 0.4 : W * 0.82, 58)
          const bd = Math.min(D * 0.78, 42)
          const [bh, rim] = [11, 1.8]
          const y = topY + topT
          for (const side of [-1, 1]) {
            k.box(
              "bowl-side",
              "Vessel sink",
              sinkMat,
              [bw, bh, rim],
              [c, y, 2 + side * (bd / 2 - rim / 2)]
            )
            k.box(
              "bowl-side",
              "Vessel sink",
              sinkMat,
              [rim, bh, bd - rim * 2],
              [c + side * (bw / 2 - rim / 2), y, 2]
            )
          }
          k.box(
            "bowl",
            "Vessel sink",
            k.derive("bowl", "sink", -0.08),
            [bw - rim * 2, 2.4, bd - rim * 2],
            [c, y, 2]
          )
          continue
        }
        const r = Math.min(21, D * 0.42, W * 0.36)
        k.lathe(
          "bowl",
          "Vessel sink",
          sinkMat,
          [
            [r * 0.55, 0],
            [r * 0.9, 6],
            [r, 13],
            [r * 0.94, 13],
            [r * 0.82, 6.5],
            [r * 0.45, 2],
            [0, 1.6],
          ],
          [c, topY + topT, 1]
        )
      }
    }
    const tap = k.slot("faucet", k.define("faucet", "#c9ccce", "chrome"))
    const lift0 = topY + topT
    const tall = basin ? 14 : 27
    for (const c of centres) {
      const z0 = -D / 2 + Math.max(4, D * 0.12)
      k.cyl("faucet-base", "Faucet base", tap, 2.3, 1.2, [c, lift0, z0])
      k.tube(
        "faucet",
        "Faucet",
        tap,
        [
          [c, lift0, z0],
          [c, lift0 + tall, z0],
          [c, lift0 + tall, z0 + 13],
          [c, lift0 + tall - 3, z0 + 13],
        ],
        1.1,
        3
      )
      k.rod(
        "faucet-lever",
        "Faucet lever",
        tap,
        [c, lift0 + tall * 0.96, z0],
        [c, lift0 + tall + 3, z0 - 4],
        0.6
      )
    }
  }
  if (extras.has("hob")) {
    const glass = k.define("hob", "#1d1e20", "screen")
    k.box(
      "hob",
      "Cooktop",
      glass,
      [Math.min(W - 4, 58), 0.6, D * 0.84],
      [0, H, 0]
    )
    const ring = k.define("ring", "#55585b", "metal")
    for (const x of [-13, 13])
      for (const z of [-D * 0.2, D * 0.19])
        k.lathe(
          "burner",
          "Cooking zone",
          ring,
          [
            [8.4, 0],
            [8.4, 0.08],
            [7.7, 0.08],
            [7.7, 0],
          ],
          [x, H + 0.6, z]
        )
  }
  if (cushion)
    k.pad(
      "cushion",
      "Seat cushion",
      k.slot("cushion", k.define("cushion", "#b9b4aa", "fabric")),
      [W - 1, cushion, D - 1],
      [0, H - cushion, 0],
      { r: 2.2, puff: 0.6 }
    )
  if (extras.has("push-bar")) {
    const mat = k.slot("frame", "legs", "body")
    k.tube(
      "push-bar",
      "Push handle",
      mat,
      [
        [x0, H - 9, zf - 2],
        [x0, H - 1, zf - 2],
        [x0, H - 1, zb + 2],
        [x0, H - 9, zb + 2],
      ],
      0.9,
      3
    )
  }
  if (extras.has("towel-rail"))
    k.tube(
      "towel-rail",
      "Towel rail",
      k.define("steel", "#b9bcbf", "metal"),
      [
        [x1, topY - 8, zf - 4],
        [x1 + 4, topY - 8, zf - 4],
        [x1 + 4, topY - 8, zb + 4],
        [x1, topY - 8, zb + 4],
      ],
      0.6,
      1.5
    )
  k.surface = {
    y: H,
    w: W,
    d: D,
    z: 0,
  }
}
