import { leg, wheel, type LegShape } from "./case"
import {
  clamp,
  horseshoe,
  luminance,
  range,
  roundedRect,
  spread,
  type Kit,
} from "./kit"
import type { V2, V3 } from "./types"

export const SEATS = [
  "square",
  "rounded",
  "round",
  "shell",
  "saddle",
  "slats",
  "sling",
  "triangle",
] as const
export type SeatShape = (typeof SEATS)[number]

export const BACKS = [
  "none",
  "panel",
  "slats-v",
  "slats-h",
  "spindles",
  "frame",
  "pad",
  "cross",
  "hoop",
  "mesh",
  "shell",
  "sling",
] as const
export type ChairBack = (typeof BACKS)[number]

export const CHAIR_LEGS = [
  "four",
  "splay",
  "sled",
  "cantilever",
  "pedestal",
  "star",
  "casters",
  "cross",
  "tripod",
  "rocker",
  "panel",
  "bentwood",
  "bent",
] as const
export type ChairLegs = (typeof CHAIR_LEGS)[number]

export const CHAIR_ARMS = ["none", "frame", "pad", "loop", "shell"] as const

export interface ChairSpec {
  family: "chair"
  seat: {
    shape: SeatShape
    height: number
    width?: number
    depth?: number
    thickness?: number
    cushion?: number
  }
  back: {
    type: ChairBack
    count?: number
    start?: number
    cushion?: boolean
    round?: number
    wrap?: number
    width?: number
  }
  arms?: (typeof CHAIR_ARMS)[number]
  legs: { type: ChairLegs; shape?: LegShape; width?: number }
  stretcher?: "none" | "sides" | "box" | "h" | "ring"
  headrest?: boolean
  tray?: boolean
}

export function starBase(
  k: Kit,
  mat: string,
  r: number,
  top: number,
  casters: boolean,
  arms = 5
) {
  const low = casters ? 6 : 1.2
  for (const i of range(arms)) {
    const a = (i / arms) * Math.PI * 2 + 0.3
    const [sx, cz] = [Math.sin(a), Math.cos(a)]
    k.beam(
      "base-arm",
      "Star base arm",
      mat,
      [sx * 2, low + 3.6, cz * 2],
      [sx * r, low + 0.8, cz * r],
      4.2,
      2.6
    )
    if (casters) wheel(k, sx * (r - 1), cz * (r - 1), 6)
    else
      k.cyl(
        "glide",
        "Glide",
        k.define("caster", "#3b3b3d", "rubber"),
        1.8,
        1.2,
        [sx * (r - 1), 0, cz * (r - 1)]
      )
  }
  k.cyl("hub", "Base hub", mat, 3.6, 5, [0, low + 1, 0])
  k.cyl("column", "Gas lift", lifted(k, mat), 2.5, Math.max(2, top - low - 5), [
    0,
    low + 5,
    0,
  ])
}

const lifted = (k: Kit, mat: string) =>
  luminance(k.mats[mat].c) > 0.6 ? mat : k.define("lift", "#4a4c4f", "metal")

function guitarPick(w: number, d: number): V2[] {
  const r = 0.34
  return range(3).flatMap((i) => {
    const a = (i / 3) * Math.PI * 2 - Math.PI / 2
    const [cx, cy] = [
      Math.cos(a) * (1 - r) * 0.62,
      Math.sin(a) * (1 - r) * 0.62,
    ]
    return range(9).map((j): V2 => {
      const b = a - Math.PI / 3 + (j / 8) * ((Math.PI * 2) / 3)
      return [
        ((cx + Math.cos(b) * (r + 0.26)) * w) / 1.92,
        ((cy + Math.sin(b) * (r + 0.26)) * d) / 1.72 + d * 0.04,
      ]
    })
  })
}

const puck = (r: number, h: number): V2[] => {
  const e = Math.min(h * 0.45, r * 0.3)
  return [
    [0, 0],
    [r - e, 0],
    [r - e * 0.25, e * 0.35],
    [r, h * 0.5],
    [r - e * 0.25, h - e * 0.35],
    [r - e, h],
    [0, h + 0.4],
  ]
}

export function buildChair(k: Kit, s: ChairSpec, [W, D, H]: V3) {
  const swivel = s.legs.type === "casters" || s.legs.type === "star"
  const hasBack = s.back.type !== "none"
  const sh = clamp(s.seat.height, 14, hasBack ? H - 6 : H)
  const cushion = clamp(s.seat.cushion ?? 0, 0, 14)
  const arms = s.arms ?? "none"
  const armW = arms === "none" || arms === "shell" ? 0 : swivel ? 6 : 4
  const sw = clamp(s.seat.width ?? W - armW * 2, W * 0.4, W)
  const sd = clamp(s.seat.depth ?? D * (hasBack ? 0.82 : 1), D * 0.4, D)
  const th = clamp(s.seat.thickness ?? 3, 0.8, 14)
  const seatMat = k.slot("seat", "body")
  const legMat = k.slot("legs", "frame", "body")
  const backMat = k.slot("back", "seat", "body")
  const lw = clamp(s.legs.width ?? 3.6, 1, 9)
  const form = s.legs.shape ?? "square"
  const type = s.legs.type
  const zf = D / 2
  const zr = zf - sd
  const top = sh - cushion
  const under = top - th
  const lean = hasBack
    ? clamp(
        (Math.atan2(Math.max(2, zr + D / 2), H - sh) * 180) / Math.PI,
        2,
        32
      )
    : 0
  const tan = Math.tan((lean * Math.PI) / 180)
  const zAt = (y: number) => zr - (y - sh) * tan
  const metal = ["metal", "chrome"].includes(k.mats[legMat]?.k ?? "")

  const rocking = type === "rocker" && arms === "loop" && !metal && hasBack
  if (type === "bentwood" || rocking)
    return bentwood(k, s, [W, D, H], sh, legMat, seatMat, rocking)

  const tubbed = arms === "shell" && hasBack
  if (tubbed) {
    const plump = ["fabric", "leather", "velvet", "fur"].includes(
      k.mats[seatMat].k
    )
    const wall = plump ? 5.5 : 2.2
    const pad = clamp(plump ? Math.max(th, 7) : Math.max(th, 3), 3, 13)
    const [w, back] = [W / 2 - wall / 2 - 1, -D / 2 + wall / 2 + 1]
    const arm = clamp(sh + (H - sh) * 0.46, sh + 8, H)
    const floor = horseshoe(w - wall * 0.3, D * 0.46, back + wall * 0.3)
    k.prism(
      "seat",
      "Seat",
      cushion ? k.slot("cushion", "seat") : seatMat,
      floor.map(([x, z]): V2 => [x, -z]),
      pad,
      [0, sh - pad / 2, 0],
      [-90, 0, 0],
      true
    )
    k.wrap(
      "shell",
      "Back and arms",
      backMat,
      horseshoe(w, D * 0.32, back),
      () => sh - pad * 0.96,
      (t) => {
        const q = clamp(1 - Math.abs(2 * t - 1) * 1.02, 0, 1)
        return arm + (H - arm) * q * q * (3 - 2 * q)
      },
      wall,
      0.1
    )
  } else if (s.seat.shape === "shell" || s.back.type === "shell") {
    const rise = H - sh
    const low = rise < 16
    const pts: V2[] = [
      [zf - 1, sh - 3],
      [zf - 6, sh - 0.6],
      [zf - sd * 0.5, sh - 2],
      [zr + sd * (low ? 0.24 : 0.12), sh - 0.6],
      ...(low
        ? ([[zr + 2, sh + rise * 0.42]] as V2[])
        : ([
            [zr + 1, sh + 6],
            [zAt(sh + rise * 0.5) + 2, sh + rise * 0.5],
          ] as V2[])),
      [low ? zr - 0.5 : Math.max(-D / 2 + 1, zAt(H)), H - 0.6],
    ]
    const tub = arms === "shell"
    const hug = clamp(s.back.wrap ?? (tub ? 0.8 : 0.25), 0, 1)
    k.slab(
      "shell",
      "Seat shell",
      seatMat,
      hasBack ? pts : pts.slice(0, 5),
      tub ? W : sw,
      clamp(th, 0.8, 5),
      {
        rows: 18,
        ends: [0.3, clamp(s.back.round ?? 0.5, 0, 1)],
        wrap: hasBack ? [1.2, 4 + hug * (tub ? sd * 0.34 : 9)] : [1, 2.4],
        soft: th > 3,
      }
    )
    if (cushion)
      k.lathe(
        "cushion",
        "Seat cushion",
        k.slot("cushion", "seat"),
        puck(Math.min(sw, sd) * 0.4, cushion + 1),
        [0, sh - 1.2, zf - sd * 0.48]
      )
  } else {
    const at: V3 = [0, top - th, zf - sd / 2]
    const soft = ["fabric", "leather", "velvet", "fur"].includes(
      k.mats[seatMat].k
    )
    if (s.seat.shape === "round" && soft)
      k.lathe(
        "seat",
        "Seat",
        seatMat,
        puck(Math.min(sw, sd) / 2, Math.max(th, 3)),
        at
      )
    else if (s.seat.shape === "round")
      k.cyl("seat", "Seat", seatMat, Math.min(sw, sd) / 2, th, at, { n: 32 })
    else if (s.seat.shape === "slats") {
      const n = clamp(Math.round(sd / 7), 3, 9)
      const each = sd / n
      for (const i of range(n))
        k.box(
          "seat-slat",
          "Seat slat",
          seatMat,
          [sw, Math.min(th, 2.4), each - 0.9],
          [0, top - Math.min(th, 2.4), zr + each * (i + 0.5)]
        )
    } else if (s.seat.shape === "sling")
      k.shell(
        "sling",
        "Seat sling",
        seatMat,
        [
          [zf - 1, sh],
          [zf - sd * 0.5, sh - 4],
          [zr + 1, sh],
        ],
        [sw, sw, sw],
        [0, 0, 0],
        0.8
      )
    else {
      if (soft && s.seat.shape !== "square")
        k.slab(
          "seat",
          "Seat",
          seatMat,
          [
            [zf, top - th / 2],
            [zr, top - th / 2],
          ],
          sw,
          Math.max(th, 3),
          { ends: [0.32, 0.32], soft: true, rows: 14 }
        )
      else if (soft)
        k.pad("seat", "Seat", seatMat, [sw, th, sd], at, {
          r: Math.min(th * 0.48, 4),
          puff: 0.5,
        })
      else if (s.seat.shape === "triangle")
        k.prism(
          "seat",
          "Seat",
          seatMat,
          guitarPick(sw, sd),
          th,
          [at[0], at[1] + th / 2, at[2]],
          [-90, 0, 0],
          true
        )
      else if (s.seat.shape === "rounded" || s.seat.shape === "saddle")
        k.prism(
          "seat",
          "Seat",
          seatMat,
          roundedRect(sw, sd, Math.min(sw, sd) * 0.16),
          th,
          [at[0], at[1] + th / 2, at[2]],
          [-90, 0, 0],
          true
        )
      else k.box("seat", "Seat", seatMat, [sw, th, sd], at, { r: 0.6 })
    }
    if (cushion)
      k.pad(
        "cushion",
        "Seat cushion",
        k.slot("cushion", "seat"),
        [sw - 1.4, cushion, sd - 1.4],
        [0, top, at[2]],
        { r: cushion * 0.45, puff: 0.7 }
      )
  }

  const lx = sw / 2 - lw / 2 - (s.seat.shape === "round" ? sw * 0.14 : 0.4)
  const lzf = zf - lw / 2 - (s.seat.shape === "round" ? sd * 0.14 : 0.6)
  const lzr = zr + lw / 2 + (s.seat.shape === "round" ? sd * 0.14 : 0)
  const spots: [number, number][] = [
    [-lx, lzr],
    [lx, lzr],
    [-lx, lzf],
    [lx, lzf],
  ]
  const legTop = s.seat.shape === "shell" ? sh - 5 : under
  const shelled = s.seat.shape === "shell" || s.back.type === "shell"

  switch (type) {
    case "four":
      for (const [x, z] of spots) {
        const fx = shelled ? x * 0.86 : x
        if (metal || form === "round")
          k.rod(
            "leg",
            "Leg",
            legMat,
            [fx, 0, z],
            [fx * 0.96, legTop, z * 0.97],
            lw / 2
          )
        else leg(k, legMat, form, fx, z, legTop, lw)
      }
      break
    case "splay":
      for (const [x, z] of spots) {
        const cz = (zf + zr) / 2
        const inner: V3 = [x * 0.62, legTop, cz + (z - cz) * 0.62]
        const outer: V3 = [x * 1.02, 0, cz + (z - cz) * 1.08]
        if (form === "square" && !metal)
          k.beam("leg", "Leg", legMat, outer, inner, lw, lw)
        else k.rod("leg", "Leg", legMat, outer, inner, lw / 2)
      }
      break
    case "bent": {
      const n = s.seat.shape === "triangle" ? 3 : 4
      for (const i of range(n)) {
        const a = (i / n) * 360 + (n === 4 ? 45 : 180)
        k.within(
          [0, 0, zf - sd / 2],
          "",
          () =>
            k.ribbon(
              "leg",
              "Bent leg",
              legMat,
              [
                [sd * 0.14, under - 1.2],
                [sd * 0.32, under - 1.3],
                [sd * 0.42, under - 4.5],
                [sd * 0.45, under * 0.62],
                [sd * 0.49, 0.4],
              ],
              clamp(lw * 1.2, 3.4, 6),
              1.8
            ),
          a
        )
      }
      break
    }
    case "tripod":
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2 + Math.PI
        k.rod(
          "leg",
          "Leg",
          legMat,
          [Math.sin(a) * sw * 0.46, 0, zf - sd / 2 + Math.cos(a) * sd * 0.46],
          [
            Math.sin(a) * sw * 0.26,
            legTop,
            zf - sd / 2 + Math.cos(a) * sd * 0.26,
          ],
          lw / 2
        )
      }
      break
    case "sled":
      for (const x of [-lx, lx])
        k.tube(
          "sled",
          "Leg frame",
          legMat,
          [
            [x * 0.9, legTop, lzr + 2],
            [x, lw / 2, lzr - 2],
            [x, lw / 2, lzf + 1],
            [x * 0.9, legTop, lzf - 3],
          ],
          lw / 2,
          4
        )
      break
    case "cantilever":
      for (const x of [-lx, lx])
        k.tube(
          "frame",
          "Cantilever frame",
          legMat,
          [
            [x, legTop, lzr],
            [x, legTop, lzf],
            [x, lw / 2, lzf],
            [x, lw / 2, lzr - 2],
          ],
          lw / 2,
          7
        )
      k.rod(
        "crossbar",
        "Rear crossbar",
        legMat,
        [-lx, lw / 2, lzr - 2],
        [lx, lw / 2, lzr - 2],
        lw / 2
      )
      break
    case "pedestal": {
      const r = Math.min(sw, sd) * 0.48
      k.lathe(
        "base",
        "Base",
        legMat,
        [
          [0, 0],
          [r, 0],
          [r, 0.8],
          [r * 0.4, 2.4],
          [2.6, 5],
          [2.4, legTop * 0.6],
          [2.6, legTop],
          [0, legTop],
        ],
        [0, 0, zf - sd / 2]
      )
      break
    }
    case "star":
    case "casters":
      k.within([0, 0, zf - sd / 2], "", () => {
        const r = clamp(Math.min(W, D) * 0.48, 18, 36)
        starBase(k, legMat, r, legTop - 3, type === "casters")
        k.box(
          "mechanism",
          "Tilt mechanism",
          k.define("lift", "#4a4c4f", "metal"),
          [17, 3.4, 20],
          [0, legTop - 3.4, 0]
        )
      })
      break
    case "cross":
      for (const x of [-lx, lx]) {
        const a: V3 = [x, 0, zf - 1]
        const b: V3 = hasBack ? [x, H, zAt(H) + 1] : [x, legTop, zr + 3]
        k.beam("frame", "Folding frame", legMat, a, b, lw * 0.6, lw)
        k.beam(
          "leg",
          "Folding leg",
          legMat,
          [x * 0.92, 0, -D / 2 + 3],
          [x * 0.92, legTop, zf - 4],
          lw * 0.6,
          lw
        )
      }
      break
    case "panel":
      for (const x of [-sw / 2 + lw / 2, sw / 2 - lw / 2])
        k.box(
          "side",
          "Side panel",
          legMat,
          [lw, legTop, sd - 2],
          [x, 0, zf - sd / 2]
        )
      break
    case "rocker":
      for (const x of [-lx, lx]) {
        k.ribbon(
          "rocker",
          "Rocker",
          legMat,
          [
            [D * 0.5, 6.5],
            [D * 0.25, 2],
            [0, 1],
            [-D * 0.25, 2],
            [-D * 0.5, 7],
          ],
          lw * 0.9,
          2.2,
          [x, 0, 0]
        )
        for (const z of [lzr, lzf])
          k.rod("leg", "Leg", legMat, [x, 2, z], [x * 0.96, legTop, z], lw / 2)
      }
      break
  }

  const stretcher = s.stretcher ?? "none"
  if (stretcher !== "none") {
    const y = sh > 55 ? sh * 0.32 : sh * 0.34
    const r = clamp(lw * 0.34, 0.6, 1.6)
    if (stretcher === "ring")
      k.tube(
        "footrest",
        "Footrest",
        legMat,
        range(20).map((i): V3 => {
          const a = (i / 20) * Math.PI * 2
          const reach = type === "pedestal" || swivel ? 0.4 : 0.49
          return [
            Math.sin(a) * sw * reach,
            y,
            zf - sd / 2 + Math.cos(a) * sd * reach,
          ]
        }),
        r,
        0,
        true
      )
    else if (type === "four" || type === "splay") {
      const f = type === "splay" ? 0.9 : 1
      const [xx, zz1, zz2] = [lx * f, lzr, lzf]
      for (const x of [-xx, xx])
        k.rod(
          "stretcher",
          "Side stretcher",
          legMat,
          [x, y, zz1],
          [x, y, zz2],
          r
        )
      if (stretcher === "h")
        k.rod(
          "stretcher",
          "Middle stretcher",
          legMat,
          [-xx, y, (zz1 + zz2) / 2],
          [xx, y, (zz1 + zz2) / 2],
          r
        )
      if (stretcher === "box") {
        k.rod(
          "footrest",
          "Footrest",
          legMat,
          [-xx, y - 4, zz2],
          [xx, y - 4, zz2],
          r
        )
        k.rod(
          "stretcher",
          "Rear stretcher",
          legMat,
          [-xx, y, zz1],
          [xx, y, zz1],
          r
        )
      }
    }
  }

  if (hasBack && !shelled && !tubbed) {
    const bt = s.back.type
    const start =
      sh +
      clamp(
        s.back.start ?? (bt === "pad" || bt === "mesh" ? 8 : 12),
        0,
        (H - sh) * 0.7
      )
    const postX = sw / 2 - lw / 2 - 0.4
    const plain = (bt === "pad" || bt === "mesh") && (metal || swivel)
    const mid = (start + H) / 2
    const span = (H - start) / Math.cos((lean * Math.PI) / 180)
    const tilt: V3 = [-lean, 0, 0]
    const onBack = (
      id: string,
      label: string,
      mat: string,
      size: V3,
      x: number,
      y: number
    ) => k.put(id, label, mat, { t: "box", s: size }, [x, y, zAt(y)], tilt)
    if (!plain && bt !== "hoop" && bt !== "sling" && type !== "cross")
      for (const x of [-postX, postX]) {
        if (form === "round" || metal)
          k.rod(
            "back-post",
            "Back post",
            legMat,
            [x, under, lzr],
            [x, H, zAt(H)],
            lw / 2
          )
        else
          k.beam(
            "back-post",
            "Back post",
            legMat,
            [x, under, lzr - 0.4],
            [x, H, zAt(H) + lw * 0.3],
            lw,
            lw * 0.8
          )
      }
    const iw = plain ? sw : postX * 2 - lw
    const n = clamp(Math.round(s.back.count ?? 3), 1, 14)
    const round = clamp(s.back.round ?? (bt === "panel" ? 0.04 : 0.3), 0, 1)
    const hug = clamp(s.back.wrap ?? 0, 0, 1)
    const bw = clamp(s.back.width ?? (hug > 0.5 ? W : iw), 14, W)
    const reach = hug * (hug > 0.75 ? sd * 0.72 : sd * 0.42)
    if (bt === "panel")
      k.slab(
        "backrest",
        "Backrest",
        backMat,
        [
          [zAt(start), start],
          [zAt(mid) - 0.4, mid],
          [zAt(H), H],
        ],
        hug > 0.3 ? bw : iw,
        1.8,
        { ends: [round * 0.7, round], wrap: [reach, reach] }
      )
    if (bt === "slats-h")
      for (const y of spread(n, start + 3, H - 3.4))
        onBack(
          "back-slat",
          "Back slat",
          backMat,
          [iw, Math.min(7.5, ((H - start) / n) * 0.62), 1.6],
          0,
          y
        )
    if (
      bt === "slats-v" ||
      bt === "spindles" ||
      bt === "cross" ||
      bt === "frame"
    ) {
      onBack(
        "top-rail",
        "Top rail",
        k.slot("frame", "legs"),
        [iw, 5, 2],
        0,
        H - 2.5
      )
      if (bt !== "spindles")
        onBack(
          "low-rail",
          "Lower rail",
          k.slot("frame", "legs"),
          [iw, 3.4, 1.8],
          0,
          start + 1.7
        )
      const [ya, yb] = [bt === "spindles" ? sh : start + 3, H - 5]
      if (bt === "slats-v")
        for (const x of spread(
          n,
          -iw / 2 + iw / (n + 1),
          iw / 2 - iw / (n + 1)
        ))
          onBack(
            "back-slat",
            "Back slat",
            backMat,
            [Math.min(5, (iw / n) * 0.5), (yb - ya) * 1.01, 1.4],
            x,
            (ya + yb) / 2
          )
      if (bt === "spindles")
        for (const x of spread(
          n,
          -iw / 2 + iw / (n + 1),
          iw / 2 - iw / (n + 1)
        ))
          k.rod(
            "spindle",
            "Spindle",
            backMat,
            [x, ya, zAt(ya)],
            [x * 1.05, yb, zAt(yb)],
            0.7
          )
      if (bt === "cross")
        for (const dir of [-1, 1])
          k.rod(
            "back-cross",
            "Back cross",
            backMat,
            [(-dir * iw) / 2, ya, zAt(ya)],
            [(dir * iw) / 2, yb, zAt(yb)],
            1
          )
      if (bt === "frame")
        onBack(
          "backrest",
          "Backrest",
          backMat,
          [iw, yb - ya, 1.2],
          0,
          (ya + yb) / 2
        )
    }
    if (bt === "pad" || bt === "mesh") {
      const thick = bt === "mesh" ? 1.4 : swivel ? 7 : 4.5
      const headless = s.headrest ? (H - start) * 0.785 : H - start
      const top = start + headless
      const path: V2[] = [
        [zAt(start), start],
        [
          zAt(start + headless * 0.4) + (swivel ? 1.6 : 0),
          start + headless * 0.4,
        ],
        [zAt(top), top],
      ]
      const ends: [number, number] = [round * 0.6, round]
      k.slab("backrest", "Backrest", backMat, path, bw, thick, {
        ends,
        wrap: [reach, reach * 0.9],
        soft: bt === "pad",
        rows: 16,
      })
      if (bt === "mesh")
        k.tube(
          "back-frame",
          "Backrest frame",
          k.slot("frame", "legs"),
          [
            [-iw * 0.47, start, zAt(start) - 0.6],
            [-iw * 0.47, start + headless, zAt(start + headless) - 0.6],
            [iw * 0.47, start + headless, zAt(start + headless) - 0.6],
            [iw * 0.47, start, zAt(start) - 0.6],
          ],
          1.1,
          5,
          true
        )
      if (swivel)
        k.tube(
          "spine",
          "Back support",
          k.slot("frame", "legs"),
          [
            [0, legTop - 1, zf - sd / 2],
            [0, legTop - 1, zr - 1],
            [
              0,
              start + headless * 0.55,
              zAt(start + headless * 0.55) - thick / 2 - 1.4,
            ],
          ],
          2,
          5
        )
      if (plain && !swivel)
        for (const side of [-1, 1]) {
          const x = side * Math.min(bw * 0.32, postX)
          const y = start + headless * 0.5
          k.tube(
            "back-post",
            "Back support",
            k.slot("frame", "legs"),
            [
              [side * Math.min(postX, bw * 0.4), under + 0.6, zr + sd * 0.16],
              [side * Math.min(postX, bw * 0.38), under + 0.6, zr - 0.6],
              [x, y, zAt(y) - thick / 2 - 0.5],
            ],
            clamp(lw * 0.42, 0.7, 1.4),
            4
          )
        }
      if (s.headrest)
        k.put(
          "headrest",
          "Headrest",
          backMat,
          { t: "pad", s: [iw * 0.66, (H - start) * 0.21, 5], r: 2.2 },
          [0, H - (H - start) * 0.1, zAt(H - (H - start) * 0.1) + 0.6],
          tilt
        )
    }
    if (bt === "hoop") {
      k.tube(
        "hoop",
        "Back hoop",
        k.slot("back", "legs"),
        [
          [-postX, sh - 1, zAt(sh)],
          [-postX * 1.04, sh + (H - sh) * 0.62, zAt(sh + (H - sh) * 0.62)],
          [-postX * 0.5, H - 1, zAt(H)],
          [postX * 0.5, H - 1, zAt(H)],
          [postX * 1.04, sh + (H - sh) * 0.62, zAt(sh + (H - sh) * 0.62)],
          [postX, sh - 1, zAt(sh)],
        ],
        lw * 0.36,
        10
      )
      for (const x of spread(clamp(n, 2, 9), -postX * 0.72, postX * 0.72))
        k.rod(
          "spindle",
          "Spindle",
          k.slot("back", "legs"),
          [x * 0.86, sh - 0.5, zAt(sh)],
          [x, H - 2.6 - Math.abs(x) * 0.3, zAt(H - 2.6)],
          0.6
        )
    }
    if (bt === "sling") {
      k.shell(
        "back-sling",
        "Back sling",
        backMat,
        [
          [zAt(start), start],
          [zAt(mid) - 2.5, mid],
          [zAt(H), H - 1],
        ],
        [sw * 0.96, sw * 0.96, sw * 0.96],
        [0, 0, 0],
        0.9
      )
      if (type !== "cross")
        for (const x of [-postX, postX])
          k.rod(
            "back-post",
            "Back post",
            legMat,
            [x, under, lzr],
            [x, H, zAt(H)],
            lw / 2
          )
    }
    if (s.back.cushion)
      k.put(
        "back-cushion",
        "Back cushion",
        k.slot("cushion", "seat"),
        { t: "pad", s: [sw * 0.92, span * 0.94, 9], r: 4, puff: 1.6 },
        [0, mid, zAt(mid) + 5.6],
        tilt
      )
  }

  if (arms !== "none" && arms !== "shell") {
    const ay = Math.min(sh + 21, H - 2)
    const x = W / 2 - 2
    const mat = k.slot("arms", "legs")
    for (const side of [-1, 1]) {
      if (arms === "frame" && !swivel) {
        k.box(
          "armrest",
          "Armrest",
          mat,
          [4.4, 2.4, sd * 0.94],
          [side * x, ay - 2.4, zf - sd * 0.5 - 1]
        )
        if (form === "round" || metal)
          k.rod(
            "arm-post",
            "Arm post",
            legMat,
            [side * lx, under, lzf],
            [side * x, ay - 2, zf - 5],
            lw * 0.45
          )
        else
          k.box(
            "arm-post",
            "Arm post",
            legMat,
            [lw * 0.9, ay - 2.4 - under, lw * 0.9],
            [side * x, under, lzf]
          )
      } else if (arms === "loop")
        k.tube(
          "arm-loop",
          "Arm loop",
          mat,
          [
            [side * (sw / 2 - 1), sh - 2, zf - sd * 0.24],
            [side * x, ay, zf - sd * 0.24],
            [side * x, ay, zr + 2],
            [side * (sw / 2 - 1), sh - 2, zr + 2],
          ],
          1.4,
          5
        )
      else {
        k.tube(
          "arm-post",
          "Arm post",
          k.slot("frame", "legs"),
          [
            [side * (sw / 2 - 6), under - 1, zf - sd * 0.45],
            [side * x, under - 1, zf - sd * 0.45],
            [side * x, ay - 3, zf - sd * 0.45],
          ],
          1.7,
          3
        )
        k.pad(
          "armrest",
          "Armrest",
          mat,
          [6, 3, Math.min(27, sd * 0.62)],
          [side * x, ay - 3, zf - sd * 0.48],
          { r: 1.4 }
        )
      }
    }
  }
  if (s.tray) {
    const y = Math.min(sh + 20, H - 3)
    k.box(
      "tray",
      "Tray",
      k.slot("tray", "seat"),
      [Math.min(W, sw + 8), 2, 24],
      [0, y, zf - 4],
      { r: 0.9 }
    )
    for (const x of [-sw / 2, sw / 2])
      k.box(
        "tray-arm",
        "Tray arm",
        k.slot("tray", "seat"),
        [1.8, y - sh + 1, 14],
        [x, sh - 1, zf - 12]
      )
  }
  k.seat = { y: sh, w: sw, d: sd, z: zf - sd / 2 }
}

function bentwood(
  k: Kit,
  s: ChairSpec,
  [W, D, H]: V3,
  sh: number,
  frame: string,
  fabric: string,
  rocking = false
) {
  const arm = clamp(sh + 14, sh + 4, H * 0.62)
  const x = W / 2 - 3
  for (const side of [-1, 1])
    k.ribbon(
      "side-frame",
      side < 0 ? "Left side frame" : "Right side frame",
      frame,
      [
        ...((rocking
          ? [
              [-D * 0.49, 12],
              [-D * 0.3, 4],
              [-D * 0.06, 1.3],
              [D * 0.2, 2.4],
              [D * 0.4, 8],
              [D * 0.47, 19],
            ]
          : [
              [-D * 0.42, 1.3],
              [-D * 0.1, 1.3],
              [D * 0.24, 1.3],
              [D * 0.43, 5],
              [D * 0.46, 17],
            ]) as V2[]),
        [D * 0.4, arm * 0.72],
        [D * 0.33, arm - 3],
        [D * 0.2, arm],
        [-D * 0.12, arm + 1],
        [-D * 0.32, arm + 3],
      ],
      5.6,
      2.4,
      [side * x, 0, 0]
    )
  const seat: V2[] = [
    [D * 0.4, sh - 5],
    [D * 0.2, sh - 8],
    [-D * 0.02, sh - 13],
    [-D * 0.14, sh - 10],
    [-D * 0.22, sh + 6],
    [-D * 0.34, sh + (H - sh) * 0.5],
    [-D * 0.47, H - 3],
  ]
  for (const side of [-1, 1])
    k.ribbon(
      "seat-frame",
      side < 0 ? "Left seat frame" : "Right seat frame",
      frame,
      seat,
      5,
      2.2,
      [side * (x - 5.6), 0, 0]
    )
  k.rod(
    "cross-rail",
    "Front cross rail",
    frame,
    [-x, sh - 9, D * 0.36],
    [x, sh - 9, D * 0.36],
    1.6
  )
  k.rod(
    "cross-rail",
    "Rear cross rail",
    frame,
    [-x, rocking ? 8 : 3.4, -D * 0.38],
    [x, rocking ? 8 : 3.4, -D * 0.38],
    1.6
  )
  const lift = clamp(s.seat.cushion ?? 9, 5, 13)
  k.shell(
    "cushion",
    "Cushion",
    fabric,
    seat.map(([z, y]): V2 => [
      z + (y > sh + 2 ? lift * 0.52 : 0.4),
      y + (y > sh + 2 ? 1.6 : lift * 0.56),
    ]),
    seat.map(() => W - 17),
    seat.map(() => 0),
    lift
  )
  k.seat = { y: sh, w: W - 16, d: D * 0.5, z: D * 0.12 }
}
