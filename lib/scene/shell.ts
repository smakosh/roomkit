import { WALL, WALL_T, type Composition, type Opening } from "../layout"
import type {
  Finish,
  FloorTexture,
  Lighting,
  Palette,
  WallTexture,
} from "../types"
import { COS30, fmt, iso, pts, PX, R2, type Point } from "./view"

const parse = (c: string) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
export function mix(a: string, b: string, k: number) {
  const [p, q] = [parse(a), parse(b)]
  return `#${p
    .map((v, i) =>
      Math.round(v * (1 - k) + q[i] * k)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`
}
export const dark = (c: string, k: number) => mix(c, "#15110d", k)
export const pale = (c: string, k: number) => mix(c, "#ffffff", k)

type Pattern = {
  spin?: number
  size: [number, number]
  body: (ink: string, pale: string) => string
}

const HERRING = Array.from({ length: 6 }, (_, k) =>
  [-120, 0, 120]
    .flatMap((ox) =>
      [-120, 0, 120].map((oy) => {
        const [x, y, v] = [k * 20 + ox, k * 20 + oy, (k + 3) * 20 + ox]
        return `M${x} ${y}h60v20h-60ZM${v} ${y - 40}h20v60h-20Z`
      })
    )
    .join("")
).join("")

const FLOORS: Record<Exclude<FloorTexture, "plain">, Pattern> = {
  planks: {
    size: [240, 72],
    body: (ink, light) =>
      `<rect width="110" height="18" fill="${light}" opacity=".28"/><rect x="60" y="36" width="130" height="18" fill="${ink}" opacity=".09"/><rect x="150" y="18" width="90" height="18" fill="${ink}" opacity=".06"/><path d="M0 0H240M0 18H240M0 36H240M0 54H240M110 0V18M30 18V36M150 18V36M190 36V54M60 36V54M90 54V72" fill="none" stroke="${ink}" stroke-opacity=".5" stroke-width="1"/>`,
  },
  herringbone: {
    spin: 45,
    size: [120, 120],
    body: (ink) =>
      `<path d="${HERRING}" fill="none" stroke="${ink}" stroke-opacity=".42" stroke-width="1"/>`,
  },
  tiles: {
    size: [60, 60],
    body: (ink) =>
      `<path d="M0 0H60M0 0V60" fill="none" stroke="${ink}" stroke-opacity=".5" stroke-width="1.6"/>`,
  },
  checker: {
    size: [80, 80],
    body: (ink) =>
      `<path d="M0 0H40V40H0ZM40 40H80V80H40Z" fill="${ink}" fill-opacity=".5"/>`,
  },
  concrete: {
    size: [300, 300],
    body: () =>
      `<rect width="300" height="300" fill="#8d8d8a" fill-opacity=".4"/><path d="M0 0H300M0 0V300" fill="none" stroke="#55534f" stroke-opacity=".35" stroke-width="1.6"/>`,
  },
  carpet: {
    size: [14, 14],
    body: (ink) =>
      `<path d="M2 3h3M9 10h3M8 2v3M2 9v3" stroke="${ink}" stroke-opacity=".34" stroke-width="1.4" stroke-linecap="round"/>`,
  },
}

const WALLS: Record<Exclude<WallTexture, "plain">, Pattern> = {
  stripes: {
    size: [40, 250],
    body: (ink) =>
      `<rect width="20" height="250" fill="${ink}" fill-opacity=".16"/>`,
  },
  brick: {
    size: [50, 25],
    body: (ink, light) =>
      `<rect width="50" height="25" fill="${ink}" fill-opacity=".1"/><path d="M0 0H50M0 12.5H50M12 0V12.5M37 12.5V25" fill="none" stroke="${light}" stroke-opacity=".75" stroke-width="1.6"/>`,
  },
  panelling: {
    size: [56, 250],
    body: (ink) =>
      `<rect width="56" height="104" fill="${ink}" fill-opacity=".09"/><path d="M0 104H56M0 98H56M8 14H48V88H8Z" fill="none" stroke="${ink}" stroke-opacity=".5" stroke-width="1.4"/>`,
  },
  tiles: {
    size: [20, 20],
    body: (ink) =>
      `<path d="M0 0H20M0 0V20" fill="none" stroke="${ink}" stroke-opacity=".38" stroke-width="1"/>`,
  },
}

const A = R2 * PX
const B = 0.5 * R2 * PX
const C = -COS30 * PX
const PLANE = {
  floor: [A, B, -A, B],
  back: [A, B, 0, C],
  left: [-A, B, 0, C],
} as const

const SKY: Record<Lighting, [string, string]> = {
  daylight: ["#bfe0f4", "#eef7fb"],
  golden: ["#f7c98b", "#fdeccb"],
  evening: ["#5d6ba3", "#d99a8d"],
  night: ["#141d3a", "#33446f"],
}

export const WASH: Record<Lighting, { color: string; k: number } | null> = {
  daylight: null,
  golden: { color: "#ffcf8c", k: 0.26 },
  evening: { color: "#a8907f", k: 0.46 },
  night: { color: "#3c4a86", k: 0.62 },
}

export function washFilter(lighting: Lighting, uid: string) {
  const w = WASH[lighting]
  if (!w) return ""
  const [r, g, b] = parse(w.color).map((v) =>
    (1 - w.k + (w.k * v) / 255).toFixed(3)
  )
  return `<filter id="${uid}-wash" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix values="${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/></filter>`
}

const quad = (points: Point[], fill: string, extra = "") =>
  `<polygon points="${pts(points)}" fill="${fill}"${extra ? ` ${extra}` : ""}/>`

const on = (side: "back" | "left", t: number, y: number, out = 0): Point =>
  side === "back" ? iso(t, y, -out) : iso(-out, y, t)

const face = (
  side: "back" | "left",
  t0: number,
  t1: number,
  y0: number,
  y1: number,
  out = 0
): Point[] => [
  on(side, t0, y0, out),
  on(side, t1, y0, out),
  on(side, t1, y1, out),
  on(side, t0, y1, out),
]

function windowSvg(
  side: "back" | "left",
  o: Opening,
  palette: Palette,
  uid: string
) {
  const [a, b] = [o.at - o.w / 2, o.at + o.w / 2]
  const [lo, hi] = [o.sill, o.sill + o.h]
  const frame = pale(palette.trim, 0.45)
  const edge = `stroke="${dark(palette.wall, 0.3)}" stroke-width=".7"`
  const deep = 7
  const out: string[] = [
    quad(face(side, a, b, lo, hi), dark(palette.wall, 0.16)),
    quad(face(side, a, b, lo, hi, deep), `url(#${uid}-sky)`),
  ]
  const [ra, rb] = [on(side, a, lo), on(side, a, hi)]
  out.push(
    quad(
      [ra, rb, on(side, a, hi, deep), on(side, a, lo, deep)],
      dark(frame, 0.14)
    ),
    quad(
      [
        on(side, a, lo),
        on(side, b, lo),
        on(side, b, lo, deep),
        on(side, a, lo, deep),
      ],
      frame
    )
  )
  const bars = o.w > 130 ? 2 : o.w > 70 ? 1 : 0
  const w = 4.5
  for (const [x0, x1, y0, y1] of [
    [a, b, hi - w, hi],
    [a, b, lo, lo + w],
    [a, a + w, lo, hi],
    [b - w, b, lo, hi],
    ...Array.from({ length: bars }, (_, i) => {
      const x = a + (o.w * (i + 1)) / (bars + 1)
      return [x - w / 2, x + w / 2, lo, hi]
    }),
  ])
    out.push(quad(face(side, x0, x1, y0, y1, deep - 1), frame, edge))
  out.push(
    quad(
      [
        on(side, a - 5, lo, 0),
        on(side, b + 5, lo, 0),
        on(side, b + 5, lo, -6),
        on(side, a - 5, lo, -6),
      ],
      frame,
      edge
    ),
    quad(
      [
        on(side, a - 5, lo, -6),
        on(side, b + 5, lo, -6),
        on(side, b + 5, lo - 3, -6),
        on(side, a - 5, lo - 3, -6),
      ],
      dark(frame, 0.12)
    )
  )
  return out.join("")
}

function doorSvg(
  side: "back" | "left",
  o: Opening,
  palette: Palette,
  uid: string
) {
  const [a, b] = [o.at - o.w / 2, o.at + o.w / 2]
  const frame = pale(palette.trim, 0.45)
  const line = `stroke="${dark(palette.wall, 0.34)}" stroke-width=".7"`
  const glass = o.kind === "glass"
  const out = [
    quad(face(side, a - 6, b + 6, 0, o.h + 6), frame, line),
    quad(
      face(side, a, b, 0, o.h),
      glass ? `url(#${uid}-sky)` : dark(palette.trim, 0.06),
      line
    ),
  ]
  if (glass)
    out.push(
      quad(face(side, a, b, 0, 14), frame, line),
      quad(face(side, a, a + 6, 0, o.h), frame, line),
      quad(face(side, b - 6, b, 0, o.h), frame, line),
      quad(face(side, a, b, o.h - 6, o.h), frame, line)
    )
  else {
    const ink = `fill="none" ${line}`
    for (const [y0, y1] of [
      [20, 92],
      [108, o.h - 18],
    ])
      out.push(
        `<polygon points="${pts(face(side, a + 13, b - 13, y0, y1))}" ${ink}/>`
      )
  }
  const [hx, hy] = on(side, b - 9, 100, -3)
  out.push(
    `<circle cx="${fmt(hx)}" cy="${fmt(hy)}" r="1.7" fill="${dark(palette.wood, 0.35)}"/>`
  )
  return out.join("")
}

function wall(
  side: "back" | "left",
  length: number,
  openings: Opening[],
  palette: Palette,
  pattern: string | null,
  uid: string
) {
  const tone = side === "back" ? palette.wall : dark(palette.wall, 0.055)
  const cap = pale(palette.wall, 0.42)
  const end = dark(palette.wall, 0.2)
  const T = WALL_T
  const start = side === "back" ? -T : 0
  const out = [
    quad(face(side, 0, length, 0, WALL), tone),
    pattern
      ? `<polygon points="${pts(face(side, 0, length, 0, WALL))}" fill="url(#${pattern}-${side})"/>`
      : "",
    quad(face(side, 0, length, 0, WALL), `url(#${uid}-shade-${side})`),
    quad(
      [
        on(side, start, WALL, T),
        on(side, length, WALL, T),
        on(side, length, WALL, 0),
        on(side, side === "back" ? 0 : 0, WALL, 0),
      ],
      cap
    ),
    quad(
      [
        on(side, length, 0, 0),
        on(side, length, 0, T),
        on(side, length, WALL, T),
        on(side, length, WALL, 0),
      ],
      end
    ),
  ]
  const skirt = pale(palette.trim, 0.3)
  const cuts = openings
    .filter((o) => o.kind !== "window")
    .map((o) => [o.at - o.w / 2 - 6, o.at + o.w / 2 + 6])
  let from = 0
  for (const [a, b] of [...cuts, [length, length]]) {
    if (a > from)
      out.push(
        quad(face(side, from, a, 0, 7, -1), skirt),
        quad(
          [
            on(side, from, 7, -1),
            on(side, a, 7, -1),
            on(side, a, 7),
            on(side, from, 7),
          ],
          pale(skirt, 0.5)
        )
      )
    from = b
  }
  for (const o of openings)
    out.push(
      o.kind === "window"
        ? windowSvg(side, o, palette, uid)
        : doorSvg(side, o, palette, uid)
    )
  return out.join("")
}

function fence(side: "back" | "left", length: number, wood: string, h = 92) {
  const out: string[] = []
  const n = Math.round(length / 13)
  for (const y of [24, h - 22])
    out.push(quad(face(side, 0, length, y, y + 7, 3), dark(wood, 0.24)))
  for (let i = 0; i < n; i++) {
    const a = (length / n) * i + 1.2
    const b = a + length / n - 2.4
    const top = h - (i % 2 ? 3 : 0)
    out.push(
      quad(face(side, a, b, 0, top), side === "back" ? wood : dark(wood, 0.09)),
      quad(
        [
          on(side, a, top),
          on(side, b, top),
          on(side, b, top, 3),
          on(side, a, top, 3),
        ],
        pale(wood, 0.3)
      )
    )
  }
  return out.join("")
}

function rail(
  side: "back" | "left" | "front" | "right",
  length: number,
  at: number,
  ink: string
) {
  const p = (t: number, y: number): Point =>
    side === "left" || side === "right" ? iso(at, y, t) : iso(t, y, at)
  const out: string[] = []
  const n = Math.round(length / 11)
  const bar = (a: Point, b: Point, w: number) =>
    `<path d="M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}" stroke="${ink}" stroke-width="${w}" stroke-linecap="round"/>`
  for (let i = 0; i <= n; i++) {
    const t = (length / n) * i
    out.push(bar(p(t, 4), p(t, 98), i % 8 ? 0.8 : 1.8))
  }
  out.push(bar(p(0, 100), p(length, 100), 2.6), bar(p(0, 6), p(length, 6), 1.2))
  return out.join("")
}

function bush(x: number, z: number, r: number, color: string) {
  const [cx, cy] = iso(x, 0, z)
  const blob = (dx: number, dy: number, k: number, c: string) =>
    `<circle cx="${fmt(cx + dx * r)}" cy="${fmt(cy + dy * r)}" r="${fmt(r * k)}" fill="${c}"/>`
  return [
    `<ellipse cx="${fmt(cx)}" cy="${fmt(cy)}" rx="${fmt(r * 1.1)}" ry="${fmt(r * 0.5)}" fill="#000" opacity=".12"/>`,
    blob(-0.5, -0.4, 0.62, dark(color, 0.18)),
    blob(0.5, -0.4, 0.62, dark(color, 0.12)),
    blob(0, -0.8, 0.74, color),
    blob(-0.24, -1.02, 0.36, pale(color, 0.16)),
  ].join("")
}

function tree(x: number, z: number, h: number, color: string) {
  const [bx, by] = iso(x, 0, z)
  const [tx, ty] = iso(x, h * 0.5, z)
  const r = h * 0.17
  const blob = (dx: number, dy: number, k: number, c: string) =>
    `<circle cx="${fmt(tx + dx * r)}" cy="${fmt(ty + dy * r)}" r="${fmt(r * k)}" fill="${c}"/>`
  return [
    `<ellipse cx="${fmt(bx)}" cy="${fmt(by)}" rx="${fmt(r * 1.2)}" ry="${fmt(r * 0.55)}" fill="#000" opacity=".12"/>`,
    `<path d="M${fmt(bx)} ${fmt(by)}L${fmt(tx)} ${fmt(ty)}" stroke="#7b5b40" stroke-width="${fmt(h * 0.03)}" stroke-linecap="round"/>`,
    blob(-0.6, -0.1, 0.8, dark(color, 0.2)),
    blob(0.62, -0.05, 0.78, dark(color, 0.12)),
    blob(0, -0.7, 1, color),
    blob(-0.28, -1, 0.5, pale(color, 0.14)),
  ].join("")
}

export interface Shell {
  defs: string
  back: string
  front: string
}

export function shellSvg(
  c: Composition,
  palette: Palette,
  o: { uid: string; lighting?: Lighting; finish?: Finish }
): Shell {
  const { w: W, d: D, openings, outdoor } = c.spec
  const { uid, finish, lighting = "daylight" } = o
  const [s0, s1] = SKY[lighting]
  const floorKind: FloorTexture =
    finish?.floor ?? (outdoor === "balcony" ? "planks" : "planks")
  const floor =
    floorKind === "plain" || outdoor === "garden" ? null : FLOORS[floorKind]
  const walls =
    !outdoor && finish?.wall && finish.wall !== "plain"
      ? WALLS[finish.wall]
      : outdoor === "balcony"
        ? WALLS.brick
        : null
  const matrix = (m: readonly number[]) =>
    `matrix(${m.map((v) => v.toFixed(4)).join(" ")} 0 0)`
  const pattern = (
    id: string,
    p: Pattern,
    plane: readonly number[],
    base: string
  ) =>
    `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${p.size[0]}" height="${p.size[1]}" patternTransform="${matrix(plane)}${p.spin ? ` rotate(${p.spin})` : ""}">${p.body(dark(base, 0.42), pale(base, 0.55))}</pattern>`
  const line = (id: string, a: Point, b: Point, from: string, to: string) =>
    `<linearGradient id="${uid}-${id}" gradientUnits="userSpaceOnUse" x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}">${from}${to}</linearGradient>`
  const defs = [
    `<linearGradient id="${uid}-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${s0}"/><stop offset="1" stop-color="${s1}"/></linearGradient>`,
    line(
      "shade-back",
      iso(0, 0, 0),
      iso(W, 0, 0),
      `<stop stop-color="#000" stop-opacity=".09"/>`,
      `<stop offset=".5" stop-color="#000" stop-opacity="0"/>`
    ),
    line(
      "shade-left",
      iso(0, 0, 0),
      iso(0, 0, D),
      `<stop stop-color="#000" stop-opacity=".12"/>`,
      `<stop offset=".6" stop-color="#000" stop-opacity=".02"/>`
    ),
    line(
      "shade-floor",
      iso(0, 0, 0),
      iso(W, 0, D),
      `<stop stop-color="#000" stop-opacity=".13"/>`,
      `<stop offset=".55" stop-color="#000" stop-opacity="0"/>`
    ),
    `<filter id="${uid}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.6"/></filter>`,
    floor ? pattern(`${uid}-floor`, floor, PLANE.floor, palette.floor) : "",
    walls ? pattern(`${uid}-wall-back`, walls, PLANE.back, palette.wall) : "",
    walls ? pattern(`${uid}-wall-left`, walls, PLANE.left, palette.wall) : "",
  ].join("")
  const grass = "#93b06a"
  const ground = outdoor === "garden" ? grass : palette.floor
  const slab = 9
  const back: string[] = []
  const T = outdoor === "garden" ? 0 : WALL_T
  if (outdoor === "garden") {
    back.push(
      tree(-46, W * 0.24, 190, "#7f9f5a"),
      tree(W * 0.46, -52, 215, "#86a862"),
      bush(-20, D * 0.7, 26, "#7c9c57")
    )
  }
  back.push(
    quad(
      [iso(0, 0, D), iso(W, 0, D), iso(W, -slab, D), iso(0, -slab, D)],
      dark(ground, 0.2)
    ),
    quad(
      [iso(W, 0, 0), iso(W, 0, D), iso(W, -slab, D), iso(W, -slab, 0)],
      dark(ground, 0.32)
    ),
    quad([iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, D), iso(0, 0, D)], ground),
    floor
      ? quad(
          [iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, D), iso(0, 0, D)],
          `url(#${uid}-floor)`
        )
      : "",
    quad(
      [iso(0, 0, 0), iso(W, 0, 0), iso(W, 0, D), iso(0, 0, D)],
      `url(#${uid}-shade-floor)`
    )
  )
  if (outdoor === "garden") {
    for (let i = 0; i < 46; i++) {
      const x = ((i * 137) % 100) / 100
      const z = ((i * 71 + 23) % 100) / 100
      const [gx, gy] = iso(x * W, 0, z * D)
      back.push(
        `<path d="M${fmt(gx)} ${fmt(gy)}l-1.4 -3.4M${fmt(gx)} ${fmt(gy)}l.2 -4M${fmt(gx)} ${fmt(gy)}l1.7 -3" stroke="${dark(grass, 0.16)}" stroke-width=".8" fill="none"/>`
      )
    }
    back.push(fence("back", W, "#c79a68"), fence("left", D, "#c79a68"))
    back.push(bush(26, 24, 20, "#7fa35a"), bush(W * 0.72, 16, 15, "#8db066"))
  } else {
    const list = (side: "back" | "left") =>
      openings.filter((x) => x.side === side)
    const name = walls ? `${uid}-wall` : null
    if (outdoor === "balcony") {
      const built = list("back").some(
        (x) => x.kind === "glass" || x.kind === "window"
      )
      const side = built || !list("left").length ? "back" : "left"
      if (side === "back") {
        back.push(wall("back", W, list("back"), palette, name, uid))
        back.push(rail("left", D, 0, "#3c4146"))
      } else {
        back.push(wall("left", D, list("left"), palette, name, uid))
        back.push(rail("back", W, 0, "#3c4146"))
      }
    } else {
      back.push(wall("left", D, list("left"), palette, name, uid))
      back.push(wall("back", W, list("back"), palette, name, uid))
      const [cx, cy] = iso(0, 0, 0)
      const [tx, ty] = iso(0, WALL, 0)
      back.push(
        `<path d="M${fmt(cx)} ${fmt(cy)}L${fmt(tx)} ${fmt(ty)}" stroke="${dark(palette.wall, 0.3)}" stroke-opacity=".4" stroke-width=".8"/>`
      )
    }
    if (lighting === "daylight" || lighting === "golden")
      for (const x of openings.filter(
        (q) => q.kind === "window" || q.kind === "glass"
      )) {
        if (x.side !== "back" && x.side !== "left") continue
        const [a, b] = [x.at - x.w / 2, x.at + x.w / 2]
        const reach = lighting === "golden" ? 1.5 : 0.9
        const near = 20 + x.sill * reach * 0.6
        const far = near + x.h * reach
        const lean = 40 * reach
        const p = (t: number, q: number): Point =>
          x.side === "back" ? iso(t, 0.2, q) : iso(q, 0.2, t)
        const limit = (x.side === "back" ? D : W) - 4
        const span = (x.side === "back" ? W : D) - 2
        const hold = (t: number) => Math.min(span, Math.max(2, t))
        if (near < limit)
          back.push(
            quad(
              [
                p(hold(a + lean * 0.4), near),
                p(hold(b + lean * 0.4), near),
                p(hold(b + lean), Math.min(limit, far)),
                p(hold(a + lean), Math.min(limit, far)),
              ],
              lighting === "golden" ? "#ffd58a" : "#ffffff",
              `opacity="${lighting === "golden" ? 0.34 : 0.2}"`
            )
          )
      }
  }
  const front: string[] = []
  for (const x of openings) {
    if (x.kind !== "door" || (x.side !== "front" && x.side !== "right"))
      continue
    const [a, b] = [x.at - x.w / 2, x.at + x.w / 2]
    const p = (t: number, q: number): Point =>
      x.side === "front" ? iso(t, 0.3, D - q) : iso(W - q, 0.3, t)
    const steps = Array.from({ length: 13 }, (_, i) => {
      const angle = (i / 12) * (Math.PI / 2)
      return p(b - Math.cos(angle) * x.w, Math.sin(angle) * x.w)
    })
    front.push(
      `<polyline points="${pts(steps)}" fill="none" stroke="${dark(palette.floor, 0.5)}" stroke-width="1" stroke-dasharray="3 3" stroke-opacity=".7"/>`,
      `<path d="M${p(b, 0).map(fmt).join(" ")}L${p(b, x.w).map(fmt).join(" ")}" stroke="${dark(palette.floor, 0.5)}" stroke-width="1.6" stroke-opacity=".8"/>`,
      quad([p(a, 0), p(b, 0), p(b, 4), p(a, 4)], pale(palette.trim, 0.3))
    )
  }
  if (outdoor === "balcony") {
    front.push()
  }
  void T
  return { defs, back: back.join(""), front: front.join("") }
}

export function frameOf(spec: Composition["spec"]) {
  const high = spec.outdoor === "garden" ? 205 : WALL + 6
  const [l] = iso(-WALL_T, 0, spec.d)
  const [r] = iso(spec.w, 0, -WALL_T)
  const [, t] = iso(0, high, 0)
  const [, b] = iso(spec.w, -12, spec.d)
  const pad = 12
  return {
    x: l - pad,
    y: t - pad,
    w: r - l + pad * 2,
    h: b - t + pad * 2,
  }
}
