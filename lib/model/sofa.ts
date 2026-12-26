import { leg, type LegShape } from "./case"
import { starBase } from "./chair"
import { clamp, horseshoe, range, spread, type Kit } from "./kit"
import type { V2, V3 } from "./types"

export const SOFA_LAYOUTS = [
  "straight",
  "chaise-left",
  "chaise-right",
  "chaise-both",
  "corner-left",
  "corner-right",
  "corner-left-chaise",
  "corner-right-chaise",
  "u",
] as const
export const ARMS = [
  "box",
  "slim",
  "round",
  "rolled",
  "slope",
  "wing",
  "pillow",
  "wood",
  "metal",
  "none",
  "tub",
] as const
export const SOFA_BACKS = [
  "cushion",
  "tight",
  "tufted",
  "channel",
  "slats",
  "roll",
  "none",
] as const
export const SOFA_BASES = [
  "legs",
  "skirt",
  "plinth",
  "sled",
  "swivel",
  "rocker",
] as const

export interface SofaSpec {
  family: "sofa"
  layout: (typeof SOFA_LAYOUTS)[number]
  seats: number
  bench?: boolean
  depth?: number
  side?: number
  arms: {
    type: (typeof ARMS)[number]
    width?: number
    height?: number
    sides?: "both" | "left" | "right" | "none"
  }
  back: {
    type: (typeof SOFA_BACKS)[number]
    height?: number
    cushions?: number
    thickness?: number
  }
  seat: { height: number; thickness?: number; tufted?: boolean }
  base: { type: (typeof SOFA_BASES)[number]; height?: number; shape?: LegShape }
  pillows?: number
  exposed?: boolean
  slats?: "h" | "v"
}

interface Frame {
  low: number
  seatY: number
  baseY: number
  cushion: number
  armW: number
  armH: number
  backT: number
  frameH: number
  H: number
}

type End = "arm" | "chaise" | "corner"
const ENDS: Record<SofaSpec["layout"], [left: End, right: End]> = {
  straight: ["arm", "arm"],
  "chaise-left": ["chaise", "arm"],
  "chaise-right": ["arm", "chaise"],
  "chaise-both": ["chaise", "chaise"],
  "corner-left": ["corner", "arm"],
  "corner-right": ["arm", "corner"],
  "corner-left-chaise": ["corner", "chaise"],
  "corner-right-chaise": ["chaise", "corner"],
  u: ["corner", "corner"],
}

export function buildSofa(k: Kit, s: SofaSpec, [W, D, H]: V3) {
  const seated = s.back.type !== "none"
  const seatY = clamp(s.seat.height, 18, seated ? H - 10 : H)
  const cushion = clamp(s.seat.thickness ?? 15, 3, seatY * 0.62)
  const low =
    s.base.type === "skirt"
      ? 0.8
      : clamp(s.base.height ?? 10, 0.8, seatY * 0.72)
  const armType = s.arms.type
  const armW =
    armType === "none"
      ? 0
      : clamp(
          s.arms.width ??
            (armType === "slim"
              ? 7
              : armType === "wood" || armType === "metal"
                ? 5
                : 18),
          3,
          W * 0.24
        )
  const [endL, endR] = ENDS[s.layout] ?? ENDS.straight
  const deep = endL !== "arm" || endR !== "arm"
  const main = deep ? clamp(s.depth ?? 95, 60, D - 25) : D
  const backT = seated
    ? clamp(
        s.back.thickness ?? (s.back.type === "cushion" ? 15 : 17),
        6,
        main * 0.34
      )
    : 0
  const f: Frame = {
    low,
    seatY,
    baseY: seatY - cushion,
    cushion,
    armW,
    armH: clamp(s.arms.height ?? seatY + 16, seatY - 4, H),
    backT,
    frameH: seated
      ? clamp(
          s.back.height ?? (s.back.type === "cushion" ? H - 8 : H),
          seatY + 6,
          H
        )
      : 0,
    H,
  }
  const zb = -D / 2
  const sides = s.arms.sides ?? "both"
  const armL = armW > 0 && (sides === "both" || sides === "left")
  const armR = armW > 0 && (sides === "both" || sides === "right")
  if (!deep) {
    section(k, s, f, { w: W, d: D, armL, armR, seats: Math.max(1, s.seats) })
    k.seat = {
      y: seatY,
      w: W - (armL ? armW : 0) - (armR ? armW : 0),
      d: D - backT,
      z: backT / 2,
    }
    return
  }
  const left = endL === "corner"
  const right = endR === "corner"
  const both = endL !== "arm" && endR !== "arm"
  const mixed = both && endL !== endR
  const run = D - main
  const rd = clamp(
    (mixed ? undefined : s.side) ?? main,
    60,
    both ? Math.min(main * 1.12, W * 0.36) : W * 0.48
  )
  const cw = clamp(s.side ?? 92, 55, W * (both ? 0.36 : 0.62))
  const extra = mixed ? Math.min(run, 70) : run
  const ends: [End, -1 | 1][] = [
    [endL, -1],
    [endR, 1],
  ]
  const longs = ends.flatMap(([end, side]) =>
    end === "chaise" ? [{ side, width: cw, extra }] : []
  )
  const free = W - (left ? rd : 0) - (right ? rd : 0) - longs.length * cw
  k.within([0, 0, zb + main / 2], "", () =>
    section(k, s, f, {
      w: W,
      d: main,
      armL: armL && !left,
      armR: armR && !right,
      seats: both
        ? Math.max(1, Math.round(free / 82)) + 2
        : Math.max(left || right ? 2 : 1, s.seats),
      ...(longs.length ? { longs } : {}),
      ...(left || right ? { wall: { left, right, depth: rd } } : {}),
    })
  )
  const count = Math.max(1, Math.round(run / 75))
  for (const [end, side] of ends)
    if (end === "corner")
      k.within(
        [side * (W / 2 - rd / 2), 0, zb + main + run / 2],
        side < 0 ? "left-" : "right-",
        () =>
          section(k, s, f, {
            w: run,
            d: rd,
            armL: side < 0 && armW > 0,
            armR: side > 0 && armW > 0,
            seats: count,
            join: true,
          }),
        side * -90
      )
  k.seat = {
    y: seatY,
    w: W - armW * 2,
    d: main - backT,
    z: zb + backT + (main - backT) / 2,
  }
}

interface Section {
  w: number
  d: number
  armL: boolean
  armR: boolean
  seats: number
  longs?: { side: -1 | 1; width: number; extra: number }[]
  wall?: { left: boolean; right: boolean; depth: number }
  join?: boolean
}

type Span = [from: number, to: number]
const even = (n: number, a: number, b: number): Span[] =>
  range(n).map((i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n])

function tub(k: Kit, f: Frame, w: number, d: number, body: string) {
  const th = clamp(f.armW, 6, 16)
  const path = horseshoe(w / 2 - th / 2, d / 2 - 1, -d / 2 + th / 2)
  const rise = (t: number) => {
    const s = clamp(1 - Math.abs(2 * t - 1) * 1.05, 0, 1)
    return s * s * (3 - 2 * s)
  }
  k.wrap(
    "tub",
    "Back and arms",
    body,
    path,
    () => f.low,
    (t) => f.armH + (f.H - f.armH) * rise(t),
    th
  )
}

function section(k: Kit, s: SofaSpec, f: Frame, o: Section) {
  const { w, d } = o
  const body = k.slot("body")
  const soft = k.slot("cushion", "body")
  const legMat = k.slot("legs", "frame", "body")
  const zb = -d / 2
  const zf = d / 2
  const x0 = -w / 2
  const x1 = w / 2
  const armL = o.armL ? f.armW : 0
  const armR = o.armR ? f.armW : 0
  const wallL = o.wall?.left ? f.backT : 0
  const wallR = o.wall?.right ? f.backT : 0
  const ix0 = x0 + armL
  const ix1 = x1 - armR
  const cx = (ix0 + ix1) / 2
  const iw = ix1 - ix0
  const seated = s.back.type !== "none"
  const exposed = Boolean(s.exposed)
  const open = s.arms.type === "wood" || s.arms.type === "metal"
  const longs = o.longs ?? []
  const sx0 = ix0 + wallL
  const sx1 = ix1 - wallR
  const cushions = s.bench ? 1 : clamp(o.seats, 1, 8)
  const chaiseL = longs.find((q) => q.side < 0)
  const chaiseR = longs.find((q) => q.side > 0)
  const from = chaiseL ? ix0 + chaiseL.width - armL : sx0
  const to = chaiseR ? ix1 - chaiseR.width + armR : sx1
  const middle = Math.max(1, cushions - longs.length)
  const seats: Span[] = [
    ...(chaiseL ? [[sx0, from] as Span] : []),
    ...even(middle, from, to),
    ...(chaiseR ? [[to, sx1] as Span] : []),
  ]
  const shaped = Boolean(o.join || o.wall || longs.length)
  const backs = shaped
    ? seats.length
    : clamp(Math.round(s.back.cushions ?? seats.length), 1, 8)
  const behind = (a: number, b: number): Span[] =>
    backs === seats.length
      ? seats.map(([p, q], i) => [i ? p : a, i < seats.length - 1 ? q : b])
      : even(backs, a, b)

  const base = s.base.type
  if (!exposed) {
    if (base === "legs") {
      const lw = clamp(f.low * 0.42, 3, 6)
      const shape = s.base.shape ?? "square"
      const round = s.arms.type === "round" || s.arms.type === "tub"
      const e = lw / 2 + (round ? 8 : 3.5)
      const xs =
        f.low < 4.5 && !o.join
          ? [ix0 + e, ...seats.slice(1).map(([a]) => a), ix1 - e]
          : w > 170
            ? [x0 + e, 0, x1 - e]
            : [x0 + e, x1 - e]
      for (const x of xs)
        for (const z of [zb + e, zf - e])
          if (!(o.join && z < 0 && x === xs[0] && xs.length > 2))
            leg(k, legMat, shape, x, z, f.low + 0.5, lw)
      for (const { side, width, extra } of longs) {
        const wide = width - (side < 0 ? armL : armR)
        const start = side < 0 ? ix0 : ix1 - wide
        for (const x of [start + e, start + wide - e])
          leg(k, legMat, shape, x, zf + extra - e, f.low + 0.5, lw)
      }
    }
    if (base === "plinth" || base === "skirt")
      k.box(
        "plinth",
        "Plinth",
        base === "skirt" ? body : k.define("plinth", "#2f2e2c", "paint"),
        [w - 5, f.low + 0.4, d - 5],
        [0, 0, 0]
      )
    if (base === "sled")
      for (const x of [x0 + 7, x1 - 7])
        k.tube(
          "sled",
          "Leg frame",
          legMat,
          [
            [x, f.low + 1, zb + 6],
            [x, 0.9, zb + 6],
            [x, 0.9, zf - 6],
            [x, f.low + 1, zf - 6],
          ],
          0.9,
          3
        )
    if (base === "swivel")
      starBase(k, legMat, Math.min(w, d) * 0.36, f.low + 1, false, 4)
    if (base === "rocker")
      for (const x of [x0 + 9, x1 - 9]) {
        k.ribbon(
          "rocker",
          "Rocker",
          legMat,
          [
            [d * 0.5, 7],
            [d * 0.25, 2],
            [0, 1.1],
            [-d * 0.25, 2],
            [-d * 0.52, 8],
          ],
          3.2,
          2.4,
          [x, 0, 0]
        )
        for (const z of [zb + d * 0.22, zf - d * 0.2])
          k.rod("leg", "Leg", legMat, [x, 2, z], [x * 0.94, f.low + 1, z], 1.6)
      }
  }

  const front = zf - (seated ? 1.5 : 0)
  if (!exposed) {
    k.pad(
      "base",
      "Seat base",
      body,
      [iw, f.baseY - f.low, front - zb],
      [cx, f.low, (front + zb) / 2],
      { r: 1.6 }
    )
    for (const { side, width, extra } of longs) {
      const lw = width - (side < 0 ? armL : armR)
      const lx = side < 0 ? ix0 + lw / 2 : ix1 - lw / 2
      k.pad(
        "chaise-base",
        "Chaise base",
        body,
        [lw, f.baseY - f.low, extra + 4],
        [lx, f.low, zf + extra / 2 - 3],
        { r: 1.6 }
      )
    }
    if (s.arms.type === "tub") tub(k, f, w, d, body)
    else if (seated) {
      const type = s.back.type
      const top = f.frameH
      if (type === "roll") {
        k.pad(
          "back",
          "Backrest",
          body,
          [iw, top - f.low - 6, f.backT],
          [cx, f.low, zb + f.backT / 2],
          { r: 3 }
        )
        k.cyl(
          "back-roll",
          "Back roll",
          body,
          f.backT * 0.56,
          iw,
          [cx, top - f.backT * 0.5 - iw / 2, zb + f.backT * 0.48],
          { rot: [0, 0, 90], n: 20 }
        )
      } else if (type === "channel") {
        const n = clamp(Math.round(iw / 11), 3, 24)
        const each = iw / n
        for (const i of range(n))
          k.pad(
            "channel",
            "Back channel",
            body,
            [each, top - f.low, f.backT],
            [ix0 + each * (i + 0.5), f.low, zb + f.backT / 2],
            { r: Math.min(each * 0.48, 5) }
          )
      } else {
        const plump = type === "tight" || type === "tufted"
        const split = type === "tight" && (s.back.cushions ?? 1) > 1
        const spans: Span[] = split ? behind(ix0, ix1) : [[ix0, ix1]]
        for (const [a, b] of spans)
          k.pad(
            "back",
            "Backrest",
            body,
            [b - a - (split ? 0.4 : 0), top - f.low, f.backT],
            [(a + b) / 2, f.low, zb + f.backT / 2],
            { r: plump ? 5 : 3, puff: plump ? 1.4 : 0 }
          )
      }
      if (type === "tufted") {
        const cols = clamp(Math.round(iw / 22), 2, 12)
        const rows = clamp(Math.round((top - f.seatY) / 16), 1, 4)
        for (const y of spread(rows, f.seatY + 12, top - 9))
          for (const x of spread(cols, ix0 + 12, ix1 - 12))
            k.pad(
              "button",
              "Button",
              k.derive("button", "body", -0.24),
              [2.4, 2.4, 1],
              [x, y, zb + f.backT + 1.2],
              { r: 0.45 }
            )
      }
    }
    for (const [wall, side] of [
      [wallL, -1],
      [wallR, 1],
    ] as const)
      if (wall)
        k.pad(
          "corner-back",
          "Corner backrest",
          body,
          [f.backT, f.frameH - f.low, d],
          [side * (w / 2 - f.backT / 2), f.low, 0],
          { r: 3 }
        )
    if (o.join && seated === false) return
  } else exposedFrame(k, s, f, o, legMat, open)

  for (const [on, side] of [
    [o.armL, -1],
    [o.armR, 1],
  ] as const)
    if (on && !(exposed && open) && s.arms.type !== "tub")
      arm(k, s, f, side, w, d, body, legMat)

  const sz0 = zb + (seated ? f.backT - 1 : 0)
  const sz1 = zf + (seated ? 0.8 : 0)
  const gap = 0.35
  const place = (a: number, b: number, z1: number, id = "seat-cushion") =>
    k.pad(
      id,
      id === "seat-cushion" ? "Seat cushion" : "Chaise cushion",
      soft,
      [b - a - gap, f.cushion, z1 - sz0],
      [(a + b) / 2, f.baseY, (sz0 + z1) / 2],
      { r: Math.min(4.5, f.cushion * 0.4), puff: seated ? 1.3 : 0.9 }
    )
  for (const [i, [a, b]] of seats.entries()) {
    const chaise =
      i === 0 && chaiseL
        ? chaiseL
        : i === seats.length - 1 && chaiseR
          ? chaiseR
          : null
    if (chaise) place(a, b, zf + chaise.extra, "chaise-cushion")
    else place(a, b, sz1)
  }
  if (s.seat.tufted) {
    const cols = clamp(Math.round((sx1 - sx0) / 24), 2, 10)
    const rows = clamp(Math.round((sz1 - sz0) / 24), 1, 4)
    for (const x of spread(cols, sx0 + 13, sx1 - 13))
      for (const z of spread(rows, sz0 + 13, sz1 - 13))
        k.pad(
          "button",
          "Button",
          k.derive("button", "body", -0.24),
          [2.4, 0.9, 2.4],
          [x, f.seatY + 0.6, z],
          { r: 0.4 }
        )
  }

  if (seated && s.back.type === "cushion") {
    const rise = f.H - f.seatY
    const thick = clamp(d * 0.18, 11, 21)
    for (const [a, b] of behind(sx0, sx1))
      k.put(
        "back-cushion",
        "Back cushion",
        soft,
        {
          t: "pad",
          s: [b - a - gap, rise * 0.99, thick],
          r: Math.min(6, thick * 0.42),
          puff: 2.2,
        },
        [(a + b) / 2, f.seatY + rise * 0.49, zb + f.backT + thick * 0.42 - 1],
        [-7, 0, 0]
      )
    for (const [wall, side] of [
      [wallL, -1],
      [wallR, 1],
    ] as const)
      if (wall)
        k.put(
          "corner-cushion",
          "Corner cushion",
          soft,
          {
            t: "pad",
            s: [d - f.backT * 2 - 4, rise * 0.98, thick],
            r: 5,
            puff: 2,
          },
          [
            side * (w / 2 - f.backT - thick * 0.4),
            f.seatY + rise * 0.49,
            zb + f.backT + thick * 0.8 + (d - f.backT * 2) / 2,
          ],
          [-7, side < 0 ? 90 : -90, 0]
        )
  }
  if (seated && !o.join && (s.pillows ?? 0) > 0) {
    const mat = k.slot("pillow", "cushion", "body")
    const n = clamp(Math.round(s.pillows ?? 0), 0, 6)
    const size = clamp((f.H - f.seatY) * 0.98, 28, 46)
    for (const i of range(n)) {
      const side = i % 2 ? 1 : -1
      const step = Math.floor(i / 2)
      k.put(
        "pillow",
        "Throw pillow",
        mat,
        { t: "pad", s: [size, size, 13], r: 5.5, puff: 1.5 },
        [
          side < 0
            ? sx0 + size * 0.52 + step * size * 0.55
            : sx1 - size * 0.52 - step * size * 0.55,
          f.seatY + size * 0.46,
          zb + f.backT + clamp(d * 0.18, 11, 21) + 7 + step * 3,
        ],
        [-16, side * -12, side * 5]
      )
    }
  }
}

function arm(
  k: Kit,
  s: SofaSpec,
  f: Frame,
  side: -1 | 1,
  w: number,
  d: number,
  body: string,
  legMat: string
) {
  const id = side < 0 ? "arm-left" : "arm-right"
  const label = side < 0 ? "Left armrest" : "Right armrest"
  const x = side * (w / 2 - f.armW / 2)
  const h = f.armH - f.low
  const type = s.arms.type
  if (type === "wood" || type === "metal") {
    const mat = k.slot("arms", "legs", "frame")
    const t = clamp(f.armW, 2, 6)
    for (const z of [-d / 2 + 6, d / 2 - 8])
      if (type === "metal")
        k.rod(
          "arm-post",
          "Arm post",
          legMat,
          [x, 0, z],
          [x, f.armH - 1, z],
          t * 0.28
        )
      else
        k.box(
          "arm-post",
          "Arm post",
          legMat,
          [t * 0.8, f.armH - 2, t * 0.8],
          [x, 0, z]
        )
    if (type === "metal")
      k.rod(
        id,
        label,
        mat,
        [x, f.armH - 1, -d / 2 + 6],
        [x, f.armH - 1, d / 2 - 8],
        t * 0.32
      )
    else
      k.box(id, label, mat, [t + 1.6, 2.4, d - 8], [x, f.armH - 2.4, 0], {
        r: 0.8,
      })
    return
  }
  if (type === "rolled") {
    k.pad(
      id,
      label,
      body,
      [f.armW * 0.82, h - f.armW * 0.35, d],
      [x - side * f.armW * 0.06, f.low, 0],
      { r: 2 }
    )
    k.cyl(
      `${id}-roll`,
      `${label} roll`,
      body,
      f.armW * 0.56,
      d - 1,
      [x, f.armH - f.armW * 0.56 - (d - 1) / 2, 0.4],
      { rot: [90, 0, 0], n: 22 }
    )
    return
  }
  if (type === "slope" || type === "wing") {
    const wing = type === "wing"
    const [zb, zf] = [-d / 2, d / 2]
    const top = wing ? f.H - 2 : f.armH
    const pts: V2[] = wing
      ? [
          [-zf, f.low],
          [-zb, f.low],
          [-zb, top - 5],
          [-zb - 3, top],
          [-zb - 12, top],
          [-zb - 21, top - 6],
          [-zb - 25, top - 18],
          [-zb - 24, f.armH + (top - f.armH) * 0.36],
          [-zb - 30, f.armH + 5],
          [-zb - 40, f.armH],
          [-zf + 3, f.armH],
          [-zf, f.armH - 4],
        ]
      : [
          [-zf, f.low],
          [-zb, f.low],
          [-zb, top],
          [-zf + d * 0.42, top - 1.5],
          [-zf + 5, f.seatY + (top - f.seatY) * 0.4],
          [-zf, f.seatY + (top - f.seatY) * 0.12],
        ]
    k.prism(id, label, body, pts, f.armW, [x, 0, 0], [0, 90, 0])
    return
  }
  if (type === "pillow") {
    k.pad(id, label, body, [f.armW, h - 7, d], [x, f.low, 0], { r: 3 })
    k.pad(
      `${id}-top`,
      `${label} cushion`,
      k.slot("cushion", "body"),
      [f.armW + 1, 9, d - 3],
      [x, f.armH - 9, 0.5],
      { r: 4, puff: 1.6 }
    )
    return
  }
  k.pad(id, label, body, [f.armW, h, d], [x, f.low, 0], {
    r: type === "round" ? f.armW * 0.48 : type === "slim" ? 1.6 : 3,
    puff: type === "round" ? 0.8 : 0,
  })
}

function exposedFrame(
  k: Kit,
  s: SofaSpec,
  f: Frame,
  o: Section,
  mat: string,
  open: boolean
) {
  const { w, d } = o
  const [zb, zf] = [-d / 2, d / 2]
  const metal = ["metal", "chrome"].includes(k.mats[mat].k)
  const t = metal ? 2.6 : 4.6
  const rail = metal ? 3 : 7
  const y = f.baseY - rail
  const seated = s.back.type !== "none"
  const posts: [number, number, number][] = [
    [-w / 2 + t / 2, zf - t / 2, o.armL && open ? f.armH - 1 : f.baseY],
    [w / 2 - t / 2, zf - t / 2, o.armR && open ? f.armH - 1 : f.baseY],
    [-w / 2 + t / 2, zb + t / 2, seated ? f.frameH : f.baseY],
    [w / 2 - t / 2, zb + t / 2, seated ? f.frameH : f.baseY],
  ]
  for (const [x, z, h] of posts)
    k.box("post", "Frame post", mat, [t, h, t], [x, 0, z])
  if (w > 150)
    for (const z of [zf - t / 2, zb + t / 2])
      k.box("mid-leg", "Middle leg", mat, [t, f.baseY, t], [0, 0, z])
  for (const z of [zf - t / 2, zb + t / 2])
    k.box("rail", "Seat rail", mat, [w - t * 2, rail, t * 0.6], [0, y, z])
  for (const x of [-w / 2 + t / 2, w / 2 - t / 2])
    k.box("side-rail", "Side rail", mat, [t * 0.6, rail, d - t * 2], [x, y, 0])
  const slats = clamp(Math.round(d / 13), 3, 9)
  for (const z of spread(slats, zb + t + 4, zf - t - 4))
    k.box(
      "seat-slat",
      "Seat slat",
      mat,
      [w - t * 2, 1.4, 6.5],
      [0, f.baseY - 1.6, z]
    )
  for (const { side, width, extra } of o.longs ?? []) {
    const lx = side * (w / 2 - width / 2)
    k.box(
      "chaise-rail",
      "Chaise rail",
      mat,
      [width, rail, t * 0.6],
      [lx, y, zf + extra - t / 2]
    )
    for (const dx of [-1, 1]) {
      const x = lx + dx * (width / 2 - t / 2)
      k.box(
        "chaise-side",
        "Chaise side rail",
        mat,
        [t * 0.6, rail, extra],
        [x, y, zf + extra / 2]
      )
      k.box(
        "chaise-leg",
        "Chaise leg",
        mat,
        [t, f.baseY, t],
        [x, 0, zf + extra - t / 2]
      )
    }
  }
  if (seated) {
    k.box(
      "back-rail",
      "Back top rail",
      mat,
      [w - t * 2, rail * 0.8, t * 0.6],
      [0, f.frameH - rail * 0.8, zb + t / 2]
    )
    k.box(
      "back-rail",
      "Back lower rail",
      mat,
      [w - t * 2, rail * 0.6, t * 0.6],
      [0, f.seatY - 2, zb + t / 2]
    )
    if (s.slats === "h") {
      const rows = clamp(Math.round((f.frameH - f.seatY) / 11), 2, 7)
      for (const y of spread(rows, f.seatY + 4, f.frameH - rail * 1.7))
        k.box(
          "back-slat",
          "Back slat",
          mat,
          [w - t * 2, 6, 1.6],
          [0, y, zb + t / 2]
        )
      for (const [on, side] of [
        [o.armL, -1],
        [o.armR, 1],
      ] as const)
        if (on)
          for (const y of spread(3, f.seatY + 2, f.armH - 7))
            k.box(
              "arm-slat",
              "Side slat",
              mat,
              [1.6, 5.5, d - t * 2],
              [side * (w / 2 - t / 2), y, 0]
            )
    }
    const n = s.slats === "h" ? 0 : clamp(Math.round(w / 13), 3, 24)
    const h = f.frameH - f.seatY - rail * 0.9
    for (const x of spread(n, -w / 2 + t + 5, w / 2 - t - 5))
      k.box(
        "back-slat",
        "Back slat",
        mat,
        [metal ? 1.4 : 4.4, h, 1.4],
        [x, f.seatY + rail * 0.3, zb + t / 2]
      )
  }
  if (open)
    for (const [on, side] of [
      [o.armL, -1],
      [o.armR, 1],
    ] as const)
      if (on) {
        k.box(
          "armrest",
          "Armrest",
          k.slot("arms", "legs", "frame"),
          [t + 2.4, 2.4, d - t * 0.4],
          [side * (w / 2 - t / 2), f.armH - 1, t * 0.2],
          { r: 0.7 }
        )
        k.box(
          "arm-rail",
          "Arm rail",
          mat,
          [t * 0.5, 3, d - t * 2],
          [side * (w / 2 - t / 2), f.seatY + (f.armH - f.seatY) * 0.4, 0]
        )
      }
}
