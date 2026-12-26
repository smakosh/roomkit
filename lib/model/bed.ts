import {
  frontPanel,
  handleOn,
  leg,
  type BuildOptions,
  type Handle,
  type LegShape,
} from "./case"
import { clamp, range, spread, type Kit } from "./kit"
import type { V2, V3 } from "./types"

export const BED_KINDS = [
  "frame",
  "day",
  "bunk",
  "loft",
  "crib",
  "canopy",
  "house",
] as const
export const BOARDS = [
  "panel",
  "framed",
  "slats-v",
  "slats-h",
  "spindles",
  "bars",
  "pad",
  "tufted",
  "channel",
  "cane",
  "storage",
  "none",
] as const
export type Board = (typeof BOARDS)[number]

export interface BedSpec {
  family: "bed"
  kind: (typeof BED_KINDS)[number]
  head: { type: Board; height?: number; count?: number; arch?: boolean }
  foot: { type: Board; height?: number; count?: number }
  rail: { height: number; top: number }
  legs: { height: number; shape?: LegShape; width?: number }
  drawers?: number
  handle?: Handle
  mattress?: number
  pillows?: number
  desk?: boolean
}

function board(
  k: Kit,
  id: "headboard" | "footboard",
  b: { type: Board; count?: number; arch?: boolean },
  w: number,
  [low, high]: [number, number],
  z: number,
  t: number,
  mat: string
) {
  const label = id === "headboard" ? "Headboard" : "Footboard"
  const h = high - low
  if (b.type === "none" || h < 3) return
  const legs = k.slot("legs", "frame", "body")
  const face = id === "headboard" ? 1 : -1
  const post = clamp(t * 1.1, 2.4, 7)
  if (b.type === "panel") {
    if (b.arch) {
      const pts: V2[] = [
        [-w / 2, low],
        [w / 2, low],
        ...range(17).map((i): V2 => {
          const a = (i / 16) * Math.PI
          return [
            (Math.cos(a) * w) / 2,
            low + h * 0.45 + Math.sin(a) * h * 0.55,
          ]
        }),
      ]
      return void k.prism(id, label, mat, pts, t, [0, 0, z])
    }
    return void k.box(id, label, mat, [w, h, t], [0, low, z], { r: 0.6 })
  }
  if (b.type === "pad" || b.type === "tufted" || b.type === "channel") {
    if (b.type === "channel") {
      const n = clamp(Math.round(b.count ?? w / 15), 3, 24)
      const each = w / n
      for (const i of range(n))
        k.pad(
          "channel",
          `${label} channel`,
          mat,
          [each, h, t],
          [-w / 2 + each * (i + 0.5), low, z],
          {
            r: Math.min(4, t * 0.45),
          }
        )
      return
    }
    k.pad(id, label, mat, [w, h, t], [0, low, z], {
      r: Math.min(4, t * 0.45),
      puff: 0.8,
    })
    if (b.type === "tufted")
      for (const y of spread(
        clamp(Math.round(h / 24), 1, 4),
        low + h * 0.4,
        high - 12
      ))
        for (const x of spread(
          clamp(Math.round(w / 28), 2, 9),
          -w / 2 + 18,
          w / 2 - 18
        ))
          k.pad(
            "button",
            "Button",
            k.derive("button", mat, -0.24),
            [2.6, 2.6, 1],
            [x, y, z + face * (t / 2 + 0.5)],
            { r: 0.45 }
          )
    return
  }
  if (b.type === "storage") {
    k.box(id, label, mat, [w, h, t], [0, low, z])
    k.box(
      `${id}-shelf`,
      "Headboard shelf",
      mat,
      [w - 3, h * 0.24, 0.6],
      [0, high - h * 0.34, z + face * (t / 2 + 0.2)]
    )
    return
  }
  const metal =
    ["metal", "chrome"].includes(k.mats[mat]?.k ?? "") || b.type === "bars"
  if (metal) {
    const r = 1.4
    k.tube(
      id,
      label,
      mat,
      [
        [-w / 2 + r, 0, z],
        [-w / 2 + r, high - (b.arch ? h * 0.3 : r), z],
        ...(b.arch ? ([[0, high + h * 0.12, z]] as V3[]) : []),
        [w / 2 - r, high - (b.arch ? h * 0.3 : r), z],
        [w / 2 - r, 0, z],
      ],
      r,
      b.arch ? 40 : 6
    )
    k.rod(
      `${id}-rail`,
      `${label} rail`,
      mat,
      [-w / 2 + r, low + 2, z],
      [w / 2 - r, low + 2, z],
      1
    )
    const n = clamp(Math.round(b.count ?? 7), 2, 18)
    for (const x of spread(n, -w / 2 + w / (n + 1), w / 2 - w / (n + 1))) {
      const drop = b.arch ? (Math.abs(x) / (w / 2)) ** 2 * h * 0.26 : 0
      k.rod(
        `${id}-bar`,
        `${label} bar`,
        mat,
        [x, low + 2, z],
        [x, high - r - drop - 1, z],
        0.7
      )
    }
    return
  }
  for (const x of [-w / 2 + post / 2, w / 2 - post / 2])
    k.box(
      `${id}-post`,
      `${label} post`,
      legs,
      [post, high, Math.max(t, post * 0.8)],
      [x, 0, z],
      { r: 0.6 }
    )
  const iw = w - post * 2
  const cap = clamp(h * 0.14, 4, 9)
  k.box(
    `${id}-rail`,
    `${label} top rail`,
    mat,
    [iw, cap, t],
    [0, high - cap - 0.5, z]
  )
  if (b.type === "framed" || b.type === "cane") {
    k.box(`${id}-rail`, `${label} lower rail`, mat, [iw, cap, t], [0, low, z])
    const fill = b.type === "cane" ? k.define("cane", "#d9b98a", "weave") : mat
    const n = b.type === "cane" ? 1 : clamp(Math.round(b.count ?? 1), 1, 6)
    const each = iw / n
    for (const i of range(n)) {
      k.box(
        `${id}-panel`,
        `${label} panel`,
        fill,
        [each - (n > 1 ? 5 : 0), h - cap * 2, t * 0.4],
        [-iw / 2 + each * (i + 0.5), low + cap, z]
      )
      if (i)
        k.box(
          `${id}-stile`,
          `${label} stile`,
          mat,
          [5, h - cap * 2, t],
          [-iw / 2 + each * i, low + cap, z]
        )
    }
    return
  }
  if (b.type === "slats-h") {
    const n = clamp(Math.round(b.count ?? 3), 1, 8)
    const area = h - cap
    for (const y of spread(n, low + 5, high - cap - (area / n) * 0.62))
      k.box(
        `${id}-slat`,
        `${label} slat`,
        mat,
        [iw, Math.min(12, (area / n) * 0.62), t * 0.6],
        [0, y - 3, z]
      )
    return
  }
  k.box(
    `${id}-rail`,
    `${label} lower rail`,
    mat,
    [iw, cap * 0.8, t],
    [0, low, z]
  )
  const n = clamp(Math.round(b.count ?? 9), 2, 26)
  for (const x of spread(n, -iw / 2 + iw / (n + 1), iw / 2 - iw / (n + 1)))
    if (b.type === "spindles")
      k.rod(
        `${id}-spindle`,
        `${label} spindle`,
        mat,
        [x, low + cap * 0.7, z],
        [x, high - cap, z],
        1
      )
    else
      k.box(
        `${id}-slat`,
        `${label} slat`,
        mat,
        [clamp((iw / n) * 0.5, 1.6, 9), h - cap * 1.8, t * 0.5],
        [x, low + cap * 0.8, z]
      )
}

export function bedding(
  k: Kit,
  w: number,
  l: number,
  y: number,
  head: number,
  thick: number,
  pillows: number,
  prefix = ""
) {
  const sheet = k.define("sheet", "#f4f2ee", "fabric")
  const duvet = k.slot("bedding", k.define("bedding", "#eceae5", "fabric"))
  k.within([0, y, 0], prefix, () => {
    k.pad("mattress", "Mattress", sheet, [w, thick, l], [0, 0, head + l / 2], {
      r: 4,
    })
    const dl = l * 0.7
    k.pad(
      "duvet",
      "Duvet",
      duvet,
      [w + 5, thick * 0.62 + 5, dl],
      [0, thick * 0.38, head + l - dl / 2 + 1.5],
      { r: 5, puff: 2 }
    )
    k.pad(
      "fold",
      "Duvet fold",
      sheet,
      [w + 4, 4, l * 0.1],
      [0, thick + 2.4, head + l - dl + l * 0.05],
      { r: 1.9 }
    )
    const n = clamp(pillows, 1, 2)
    const pw = n === 1 ? Math.min(62, w * 0.74) : Math.min(68, w / 2 - 3)
    for (const x of n === 1 ? [0] : [-w / 4, w / 4])
      k.put(
        "pillow",
        "Pillow",
        k.slot("pillow", sheet),
        { t: "pad", s: [pw, 13, 40], r: 5.6, puff: 3 },
        [x, thick + 8, head + 24],
        [24, 0, 0]
      )
  })
}

export function buildBed(k: Kit, s: BedSpec, size: V3, o: BuildOptions) {
  if (s.kind === "crib") return crib(k, s, size)
  if (s.kind === "day") return daybed(k, s, size, o)
  if (s.kind === "bunk" || s.kind === "loft") return stacked(k, s, size)
  const [W, L, H] = size
  const body = k.slot("body")
  const headMat = k.slot("headboard", "body")
  const footMat = k.slot("footboard", "headboard", "body")
  const tall = s.kind === "canopy" || s.kind === "house"
  const headH = clamp(
    s.head.type === "none" ? 0 : (s.head.height ?? (tall ? 100 : H)),
    0,
    H
  )
  const soft = ["pad", "tufted", "channel"].includes(s.head.type)
  const ht =
    s.head.type === "none"
      ? 0
      : s.head.type === "storage"
        ? 18
        : soft
          ? 9
          : s.head.type === "bars"
            ? 3
            : 3.4
  const ft =
    s.foot.type === "none"
      ? 0
      : ["pad", "tufted", "channel"].includes(s.foot.type)
        ? 8
        : s.foot.type === "bars"
          ? 3
          : 3.4
  const railT = soft ? 5 : k.mats[body]?.k === "metal" ? 2.6 : 2.4
  const top = clamp(s.rail.top, 14, 70)
  const railH = clamp(s.rail.height, 2.4, top)
  const z0 = -L / 2
  const z1 = L / 2
  const legH = Math.max(0, top - railH)
  const legMat = k.slot("legs", "body")
  if (ht)
    board(
      k,
      "headboard",
      s.head,
      W,
      [s.head.type === "panel" || soft ? Math.min(legH, 24) : top - 6, headH],
      z0 + ht / 2,
      ht,
      headMat
    )
  if (ft)
    board(
      k,
      "footboard",
      s.foot,
      W,
      [
        s.foot.type === "panel" || soft ? legH : Math.min(top - 6, legH + 4),
        clamp(s.foot.height ?? top + 4, top - 2, H),
      ],
      z1 - ft / 2,
      ft,
      footMat
    )
  const rl = L - ht - ft
  const rz = z0 + ht + rl / 2
  for (const x of [-W / 2 + railT / 2, W / 2 - railT / 2])
    if (soft || k.mats[body]?.k === "fabric")
      k.pad("side-rail", "Side rail", body, [railT, railH, rl], [x, legH, rz], {
        r: 1.6,
      })
    else
      k.box("side-rail", "Side rail", body, [railT, railH, rl], [x, legH, rz])
  if (!ft)
    k.box(
      "foot-rail",
      "Foot rail",
      body,
      [W - railT * 2, railH, railT],
      [0, legH, z1 - railT / 2]
    )
  if (legH > 1.5) {
    const lw = clamp(s.legs.width ?? 5, 2.4, 10)
    const shape = s.legs.shape ?? "square"
    const framed = ![
      "panel",
      "pad",
      "tufted",
      "channel",
      "none",
      "storage",
    ].includes(s.head.type)
    for (const x of [-W / 2 + lw / 2 + 1, W / 2 - lw / 2 - 1]) {
      if (!framed)
        leg(k, legMat, shape, x, z0 + ht / 2 + lw / 2, Math.max(legH, 1), lw)
      if (!ft || ["panel", "pad", "tufted", "channel"].includes(s.foot.type))
        leg(k, legMat, shape, x, z1 - lw / 2 - 1.2, legH, lw)
    }
    if (W > 120)
      k.box(
        "mid-leg",
        "Middle leg",
        k.define("steel", "#b9bcbf", "metal"),
        [3, top - 4, 3],
        [0, 0, 6]
      )
  }
  const n = clamp(Math.round(s.drawers ?? 0), 0, 4)
  if (n) {
    const each = (rl - 4) / n
    const h = Math.max(12, Math.min(top - 3, railH > 18 ? railH - 4 : top - 4))
    const y = railH > 18 ? legH + 2 : 1.6
    const mat = k.slot("front", "body")
    for (const side of [-1, 1])
      for (const i of range(n)) {
        const z = z0 + ht + 2 + each * (i + 0.5)
        k.group(
          `drawer-${side < 0 ? "l" : "r"}${i + 1}`,
          { t: "slide", by: [side * 44, 0, 0] },
          () => {
            k.within(
              [side * (W / 2 + 0.6), 0, z],
              "",
              () => {
                frontPanel(
                  k,
                  "drawer-front",
                  "Drawer front",
                  mat,
                  "flat",
                  [-each / 2 + 0.4, each / 2 - 0.4, y, y + h],
                  0
                )
                handleOn(
                  k,
                  s.handle ?? "none",
                  [-each / 2, each / 2, y, y + h],
                  0,
                  "drawer"
                )
              },
              side * 90
            )
            if (o.interior) {
              const inner = k.define("inside", "#efece6", "paint")
              k.box(
                "drawer-base",
                "Bed drawer",
                inner,
                [Math.min(56, W / 2 - 4), h * 0.55, each - 3],
                [side * (W / 2 - 2 - Math.min(56, W / 2 - 4) / 2), y + 0.6, z]
              )
            }
          }
        )
      }
  }
  const thick = clamp(s.mattress ?? 20, 10, 30)
  const base = Math.max(6, top - (railH > 12 ? 7 : 2))
  const slats = clamp(Math.round(rl / 14), 8, 17)
  if (o.interior)
    for (const z of spread(slats, z0 + ht + 7, z1 - ft - 7))
      k.box(
        "slat",
        "Bed slat",
        k.define("slats", "#e2c79c", "wood"),
        [W - railT * 2 - 0.6, 1.8, 7],
        [0, base - 1.8, z]
      )
  bedding(
    k,
    W - railT * 2 - 1.2,
    rl - 1.6,
    base,
    z0 + ht + 0.8,
    thick,
    s.pillows ?? (W > 120 ? 2 : 1)
  )
  if (tall) {
    const p = k.mats[body]?.k === "metal" ? 2.6 : 5
    const mat = k.slot("canopy", "body")
    const eave = s.kind === "house" ? H * 0.7 : H
    for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
      for (const z of [z0 + p / 2, z1 - p / 2])
        k.box("canopy-post", "Canopy post", mat, [p, eave, p], [x, 0, z])
    for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
      k.box(
        "canopy-rail",
        "Canopy side rail",
        mat,
        [p, p, L - p * 2],
        [x, eave - p, 0]
      )
    for (const z of [z0 + p / 2, z1 - p / 2]) {
      k.box(
        "canopy-rail",
        "Canopy end rail",
        mat,
        [W - p * 2, p, p],
        [0, eave - p, z]
      )
      if (s.kind === "house")
        for (const side of [-1, 1])
          k.beam(
            "rafter",
            "Roof rafter",
            mat,
            [side * (W / 2 - p / 2), eave - 1, z],
            [0, H - p / 2, z],
            p,
            p
          )
    }
    if (s.kind === "house")
      k.box("ridge", "Roof ridge", mat, [p, p, L], [0, H - p, 0])
  }
  k.surface = { y: base + thick + 4, w: W, d: L * 0.7, z: L * 0.12 }
}

function daybed(k: Kit, s: BedSpec, [W, D, H]: V3, o: BuildOptions) {
  const body = k.slot("body")
  const mat = k.slot("headboard", "body")
  const t = ["pad", "tufted", "channel"].includes(s.head.type) ? 9 : 2.8
  const top = clamp(s.rail.top, 14, 60)
  const railH = clamp(s.rail.height, 6, top)
  const headH = clamp(s.head.height ?? H, top + 4, H)
  k.within([0, 0, -D / 2 + t / 2], "", () =>
    board(
      k,
      "headboard",
      s.head,
      W - t * 2,
      [Math.min(18, top), headH],
      0,
      t,
      mat
    )
  )
  for (const side of [-1, 1])
    k.within(
      [side * (W / 2 - t / 2), 0, 0],
      side < 0 ? "left-" : "right-",
      () =>
        board(
          k,
          "headboard",
          s.foot.type === "none" ? s.head : s.foot,
          D,
          [Math.min(12, top), clamp(s.foot.height ?? headH, top, H)],
          0,
          t,
          mat
        ),
      side * -90
    )
  k.box(
    "front-rail",
    "Front rail",
    body,
    [W - t * 2, Math.min(railH, 12), 2.4],
    [0, top - Math.min(railH, 12), D / 2 - 1.2]
  )
  const n = clamp(Math.round(s.drawers ?? 0), 0, 4)
  if (n) {
    const each = (W - t * 2) / n
    const h = top - Math.min(railH, 12) - 2.4
    const front = k.slot("front", "body")
    for (const i of range(n)) {
      const x = -W / 2 + t + each * (i + 0.5)
      k.group(`drawer-${i + 1}`, { t: "slide", by: [0, 0, 46] }, () => {
        frontPanel(
          k,
          "drawer-front",
          "Drawer front",
          front,
          "flat",
          [x - each / 2 + 0.3, x + each / 2 - 0.3, 1.6, 1.6 + h],
          D / 2
        )
        handleOn(
          k,
          s.handle ?? "knob",
          [x - each / 2, x + each / 2, 1.6, 1.6 + h],
          D / 2,
          "drawer"
        )
        if (o.interior)
          k.box(
            "drawer-base",
            "Bed drawer",
            k.define("inside", "#efece6", "paint"),
            [each - 4, h * 0.6, D * 0.7],
            [x, 2.4, D / 2 - 2 - D * 0.35]
          )
      })
    }
  }
  const thick = clamp(s.mattress ?? 18, 8, 28)
  const base = top - 5
  const sheet = k.slot("bedding", k.define("bedding", "#eceae5", "fabric"))
  k.pad(
    "mattress",
    "Mattress",
    sheet,
    [W - t * 2 - 1, thick, D - t - 2],
    [0, base, t / 2],
    { r: 4, puff: 1 }
  )
  const pillow = k.slot("pillow", k.define("pillow", "#d8d2c6", "fabric"))
  for (const x of spread(3, -W * 0.32, W * 0.32))
    k.put(
      "pillow",
      "Back cushion",
      pillow,
      { t: "pad", s: [48, 42, 13], r: 5.5, puff: 2 },
      [x, base + thick + 20, -D / 2 + t + 11],
      [-14, 0, 0]
    )
  k.seat = { y: base + thick, w: W - t * 2, d: D - t, z: 0 }
}

function stacked(k: Kit, s: BedSpec, [W, L, H]: V3) {
  const body = k.slot("body")
  const metal = k.mats[body]?.k === "metal"
  const p = metal ? 3.4 : 5.4
  const rail = metal ? 3 : 12
  const upper = H - 34
  const lower = s.kind === "bunk" ? clamp(s.rail.top, 18, 45) : 0
  const [z0, z1] = [-L / 2, L / 2]
  for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
    for (const z of [z0 + p / 2, z1 - p / 2])
      k.box("post", "Post", body, [p, H, p], [x, 0, z])
  const deck = (y: number, name: string, guard: boolean) => {
    for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
      k.box(
        `${name}-rail`,
        "Side rail",
        body,
        [metal ? 2.6 : 2.4, rail, L - p * 2],
        [x, y - rail, 0]
      )
    for (const z of [z0 + p / 2, z1 - p / 2])
      k.box(
        `${name}-end`,
        "End rail",
        body,
        [W - p * 2, rail, metal ? 2.6 : 2.4],
        [0, y - rail, z]
      )
    if (guard)
      for (const h of [y + 13, y + 27]) {
        for (const z of [z0 + p / 2, z1 - p / 2])
          k.box(
            "guard-end",
            "Guard rail end",
            body,
            [W - p * 2, metal ? 2.4 : 6, 2],
            [0, h, z]
          )
        k.box(
          "guard",
          "Guard rail",
          body,
          [2, metal ? 2.4 : 6, L - p * 2],
          [-W / 2 + p / 2, h, 0]
        )
        k.box(
          "guard",
          "Guard rail",
          body,
          [2, metal ? 2.4 : 6, L * 0.62],
          [W / 2 - p / 2, h, z0 + p + L * 0.31]
        )
      }
    bedding(k, W - p * 2, L - p * 2 - 2, y - 5, z0 + p + 1, 13, 1, `${name}-`)
  }
  if (lower) deck(lower, "lower", false)
  deck(upper, "upper", true)
  const lx = W / 2 + 1
  const lz = z1 - L * 0.17
  for (const z of [lz - 18, lz + 18])
    k.box("ladder", "Ladder rail", body, [3, H - 6, 4], [lx, 0, z])
  for (const y of spread(clamp(Math.round(upper / 28), 3, 7), 24, upper - 8))
    k.box("rung", "Ladder rung", body, [3, 2.4, 33], [lx, y, lz])
  if (s.desk) {
    const mat = k.slot("top", "body")
    k.box(
      "desk",
      "Desk top",
      mat,
      [W * 0.6, 2.4, L - p * 2],
      [-W * 0.18, 72, 0]
    )
  }
  k.surface = { y: lower ? lower + 8 : 0, w: W, d: L, z: 0 }
}

function crib(k: Kit, s: BedSpec, [W, L, H]: V3) {
  const body = k.slot("body")
  const p = 4.2
  const base = clamp(s.rail.top, 14, 60)
  const legH = clamp(s.legs.height, 4, base)
  const t = 2.4
  for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
    for (const z of [-L / 2 + p / 2, L / 2 - p / 2])
      k.box(
        "post",
        "Corner post",
        k.slot("legs", "body"),
        [p, H, p],
        [x, 0, z],
        { r: 0.8 }
      )
  const side = (w: number, id: string, label: string) => {
    k.box(`${id}-top`, `${label} top rail`, body, [w, 4.4, t], [0, H - 5, 0])
    k.box(`${id}-low`, `${label} lower rail`, body, [w, 5, t], [0, legH, 0])
    const n = Math.max(4, Math.round(w / 7.4))
    for (const x of spread(n, -w / 2 + w / (n + 1), w / 2 - w / (n + 1)))
      k.box(
        `${id}-bar`,
        `${label} bar`,
        body,
        [1.7, H - legH - 9.4, 1.4],
        [x, legH + 5, 0]
      )
  }
  const solid = s.head.type === "panel"
  for (const dir of [-1, 1]) {
    k.within(
      [dir * (W / 2 - p / 2), 0, 0],
      dir < 0 ? "left-" : "right-",
      () => side(L - p * 2, "side", "Side"),
      90
    )
    k.within(
      [0, 0, dir * (L / 2 - p / 2)],
      dir < 0 ? "back-" : "front-",
      () => {
        if (solid)
          k.box(
            "end",
            "End panel",
            k.slot("headboard", "body"),
            [W - p * 2, H - legH - 2, t],
            [0, legH, 0]
          )
        else side(W - p * 2, "end", "End")
      }
    )
  }
  k.box(
    "crib-base",
    "Crib base",
    body,
    [W - p * 2, 2, L - p * 2],
    [0, base - 2, 0]
  )
  k.pad(
    "mattress",
    "Mattress",
    k.define("sheet", "#f4f2ee", "fabric"),
    [W - p * 2 - 1, 9, L - p * 2 - 1],
    [0, base, 0],
    { r: 3 }
  )
  k.pad(
    "blanket",
    "Blanket",
    k.slot("bedding", k.define("bedding", "#dfe6e4", "fabric")),
    [W - p * 2 - 3, 4, L * 0.5],
    [0, base + 7, L * 0.17],
    { r: 1.9 }
  )
  if (s.drawers)
    for (const i of range(clamp(s.drawers, 1, 2)))
      k.box(
        "drawer-front",
        "Drawer front",
        k.slot("front", "body"),
        [1.8, legH - 5, L / 2 - 6],
        [W / 2 - 0.9, 3, (i ? 1 : -1) * (L / 4 - 2)]
      )
}
