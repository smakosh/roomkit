import { handleOn, leg, wheel } from "./case"
import {
  clamp,
  ellipse,
  pebble,
  range,
  roundedRect,
  spread,
  type Kit,
} from "./kit"
import type { V2, V3 } from "./types"

export const OUTLINES = [
  "rect",
  "rounded",
  "round",
  "oval",
  "arch",
  "pebble",
] as const
export type Outline = (typeof OUTLINES)[number]

const ring = (pts: V2[], inset: number): V2[] => {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const [cx, cy] = [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ]
  const [w, h] = [
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  ]
  const [fx, fy] = [(w - inset * 2) / w, (h - inset * 2) / h]
  return pts.map(([x, y]) => [cx + (x - cx) * fx, cy + (y - cy) * fy])
}

export function outline(shape: Outline, w: number, h: number): V2[] {
  if (shape === "round" || shape === "oval") return ellipse(w, h, 40)
  if (shape === "pebble") return pebble(w, h)
  if (shape === "rounded") return roundedRect(w, h, Math.min(w, h) * 0.12)
  if (shape === "arch") {
    const r = w / 2
    const flat = Math.max(0, h - r)
    return [
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      ...range(19).map((i): V2 => {
        const a = (i / 18) * Math.PI
        return [Math.cos(a) * r, -h / 2 + flat + Math.sin(a) * Math.min(r, h)]
      }),
    ]
  }
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ]
}

export interface MirrorSpec {
  family: "mirror"
  shape: Outline
  frame: number
  stand?: boolean
  shelf?: boolean
  doors?: number
}

export function buildMirror(k: Kit, s: MirrorSpec, [W, D, H]: V3) {
  const frame = k.slot("frame", "body")
  const glass = k.define("mirror", "#c9d6da", "mirror")
  const lean = s.stand ? 6 : 0
  const pts = outline(s.shape, W, H)
  const t = clamp(D * (s.stand ? 0.12 : 0.7), 1.2, 5)
  const z = s.stand ? D * 0.12 : -D / 2 + t / 2
  const rot: V3 | undefined = lean ? [-lean, 0, 0] : undefined
  k.prism("frame", "Mirror frame", frame, pts, t, [0, H / 2, z], rot)
  const inset = clamp(s.frame, 0.4, Math.min(W, H) * 0.3)
  k.prism(
    "glass",
    "Mirror glass",
    glass,
    ring(pts, inset),
    0.5,
    [0, H / 2, z + t / 2 + 0.12],
    rot
  )
  if (s.stand) {
    for (const x of [-W * 0.34, W * 0.34])
      k.rod(
        "stand",
        "Stand leg",
        frame,
        [x, H * 0.62, z - t],
        [x, 0.8, -D / 2 + 1],
        1
      )
    k.rod(
      "stand-bar",
      "Stand bar",
      frame,
      [-W * 0.34, H * 0.18, -D / 2 + 3],
      [W * 0.34, H * 0.18, -D / 2 + 3],
      0.8
    )
  }
  if (s.shelf)
    k.box("shelf", "Shelf", frame, [W, 1.8, Math.min(D, 14)], [0, 0, 0])
}

export const RUG_PATTERNS = [
  "solid",
  "border",
  "stripes",
  "grid",
  "checks",
  "diamonds",
  "abstract",
  "medallion",
  "dots",
] as const
export interface RugSpec {
  family: "rug"
  shape: Outline
  pattern: (typeof RUG_PATTERNS)[number]
  pile?: number
  fringe?: boolean
  stripes?: number
}

export function buildRug(k: Kit, s: RugSpec, [W, D]: V3) {
  const pile = clamp(s.pile ?? 1, 0.5, 4)
  const base = k.slot("body")
  const b = k.slot("second", k.derive("second", "body", -0.24))
  const c = k.slot("third", "second", "body")
  const flat: V3 = [-90, 0, 0]
  const layer = (id: string, mat: string, pts: V2[], y: number, x = 0, z = 0) =>
    k.prism(id, "Pattern", mat, pts, 0.12, [x, y, z], flat)
  const top = pile + 0.06
  const pts = outline(s.shape, W, D)
  k.prism("rug", "Rug", base, pts, pile, [0, pile / 2, 0], flat)
  const box = s.shape === "rect" || s.shape === "rounded"
  const rect = (w: number, h: number): V2[] => outline("rect", w, h)
  const m = Math.min(W, D)
  if (s.pattern === "border" || s.pattern === "medallion") {
    layer("border", b, ring(pts, m * 0.07), top)
    layer("field", base, ring(pts, m * 0.1), top + 0.12)
  }
  if (s.pattern === "medallion") {
    layer("field-2", c, ring(pts, m * 0.17), top + 0.24)
    layer(
      "medallion",
      b,
      ellipse(W * 0.4, D * 0.4, 4).map((p): V2 => p),
      top + 0.36
    )
    layer("medallion-2", base, ellipse(W * 0.26, D * 0.26, 24), top + 0.48)
  }
  if (box && s.pattern === "stripes") {
    const n = clamp(Math.round(s.stripes ?? 7), 2, 22)
    const each = W / n
    for (const i of range(n))
      if (i % 2)
        layer(
          "stripe",
          i % 4 === 3 ? c : b,
          rect(each * 0.98, D - 0.8),
          top,
          -W / 2 + each * (i + 0.5)
        )
  }
  if (box && (s.pattern === "grid" || s.pattern === "checks")) {
    const cell = clamp(m / 6, 12, 40)
    const nx = Math.max(2, Math.round(W / cell))
    const nz = Math.max(2, Math.round(D / cell))
    if (s.pattern === "checks") {
      for (const i of range(nx))
        for (const j of range(nz))
          if ((i + j) % 2)
            layer(
              "check",
              b,
              rect(W / nx - 0.2, D / nz - 0.2),
              top,
              -W / 2 + (W / nx) * (i + 0.5),
              -D / 2 + (D / nz) * (j + 0.5)
            )
    } else {
      for (const i of range(nx - 1))
        layer("line", b, rect(1.6, D - 1), top, -W / 2 + (W / nx) * (i + 1))
      for (const j of range(nz - 1))
        layer(
          "line",
          b,
          rect(W - 1, 1.6),
          top + 0.02,
          0,
          -D / 2 + (D / nz) * (j + 1)
        )
    }
  }
  if (s.pattern === "diamonds" || s.pattern === "dots") {
    const cell = clamp(m / 5, 14, 44)
    const nx = Math.max(2, Math.round(W / cell))
    const nz = Math.max(2, Math.round(D / cell))
    for (const i of range(nx))
      for (const j of range(nz)) {
        const [x, z] = [
          -W / 2 + (W / nx) * (i + 0.5),
          -D / 2 + (D / nz) * (j + 0.5),
        ]
        if (!box && Math.hypot(x / (W / 2), z / (D / 2)) > 0.82) continue
        const [w, h] = [(W / nx) * 0.72, (D / nz) * 0.72]
        layer(
          "motif",
          (i + j) % 2 ? b : c,
          s.pattern === "dots"
            ? ellipse(w * 0.7, w * 0.7, 14)
            : [
                [0, -h / 2],
                [w / 2, 0],
                [0, h / 2],
                [-w / 2, 0],
              ],
          top,
          x,
          z
        )
      }
  }
  if (s.pattern === "abstract") {
    layer(
      "shape",
      b,
      pebble(W * 0.52, D * 0.46, 28, 0.2),
      top,
      -W * 0.16,
      -D * 0.18
    )
    layer(
      "shape",
      c,
      pebble(W * 0.4, D * 0.36, 28, 0.7),
      top + 0.12,
      W * 0.2,
      D * 0.2
    )
    layer(
      "shape",
      b,
      pebble(W * 0.2, D * 0.18, 20, 0.5),
      top + 0.24,
      W * 0.26,
      -D * 0.28
    )
  }
  if (s.fringe && box)
    for (const side of [-1, 1]) {
      const n = clamp(Math.round(D / 4), 10, 60)
      for (const z of spread(n, -D / 2 + 1, D / 2 - 1))
        k.box(
          "fringe",
          "Fringe",
          k.slot("fringe", k.derive("fringe", "body", 0.35)),
          [4.5, 0.5, 0.9],
          [side * (W / 2 + 2), 0, z]
        )
    }
}

export const DECOR = [
  "vessel",
  "candle",
  "lantern",
  "clock",
  "frame",
  "figure",
  "books",
  "basket",
  "box",
  "wreath",
  "speaker",
  "toy",
  "shark",
  "bear",
] as const
export interface DecorSpec {
  family: "decor"
  kind: (typeof DECOR)[number]
  profile?: number[]
  shape?: Outline
  frame?: number
  count?: number
  lid?: boolean
  handles?: boolean
}

export function buildDecor(k: Kit, s: DecorSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const second = k.slot("second", "body")
  const n = clamp(Math.round(s.count ?? 1), 1, 6)
  switch (s.kind) {
    case "vessel":
    case "candle": {
      const raw =
        s.profile && s.profile.length > 2
          ? s.profile
          : [0.6, 0.85, 1, 0.95, 0.7, 0.5, 0.55]
      const max = Math.max(...raw, 0.01)
      const each = n > 1 ? W / n : W
      for (const i of range(n)) {
        const f = n > 1 ? 1 - i * 0.16 : 1
        const r = (Math.min(each, D) / 2) * (n > 1 ? 0.94 : 1)
        const h = H * f
        const pts: V2[] = raw.map((v, j) => [
          Math.max(0.15, (v / max) * r),
          (j / (raw.length - 1)) * h,
        ])
        const lip = pts[pts.length - 1][0]
        const t = Math.min(0.9, lip * 0.3)
        k.lathe(
          s.kind,
          s.kind === "candle" ? "Candle holder" : "Vase",
          body,
          [
            [0, 0],
            ...pts,
            [lip - t, h],
            [Math.max(0.1, lip - t * 1.6), h * 0.8],
            [0, h * 0.74],
          ],
          [n > 1 ? -W / 2 + each * (i + 0.5) : 0, 0, 0]
        )
        if (s.kind === "candle")
          k.cyl(
            "candle",
            "Candle",
            k.define("candle", "#f3ead9", "ceramic"),
            Math.min(1.2, lip * 0.7),
            Math.max(4, h * 0.3),
            [n > 1 ? -W / 2 + each * (i + 0.5) : 0, h * 0.92, 0]
          )
      }
      break
    }
    case "lantern": {
      const p = clamp(W * 0.06, 0.8, 2.4)
      k.box("floor", "Lantern base", body, [W, p, D], [0, 0, 0])
      for (const x of [-W / 2 + p / 2, W / 2 - p / 2])
        for (const z of [-D / 2 + p / 2, D / 2 - p / 2])
          k.box("post", "Lantern post", body, [p, H * 0.72, p], [x, p, z])
      k.box("roof", "Lantern roof", body, [W, p, D], [0, H * 0.72 + p, 0])
      k.put(
        "cap",
        "Lantern cap",
        body,
        { t: "cyl", r: W * 0.6, r2: W * 0.16, h: H * 0.13, n: 4 },
        [0, H * 0.72 + p * 2 + H * 0.065, 0]
      )
      for (const z of [-D / 2 + p / 2, D / 2 - p / 2])
        k.box(
          "pane",
          "Glass pane",
          k.define("glass", "#cfe0e2", "glass"),
          [W - p * 2, H * 0.7, 0.3],
          [0, p, z]
        )
      k.cyl(
        "candle",
        "Candle",
        k.define("candle", "#f3ead9", "ceramic"),
        W * 0.17,
        H * 0.26,
        [0, p, 0]
      )
      k.tube(
        "handle",
        "Handle",
        body,
        [
          [-W * 0.16, H * 0.88, 0],
          [-W * 0.16, H - 0.5, 0],
          [W * 0.16, H - 0.5, 0],
          [W * 0.16, H * 0.88, 0],
        ],
        0.4,
        3
      )
      k.light.push({ at: [0, H * 0.36, 0], spread: "all", power: 0.25 })
      break
    }
    case "clock": {
      const face = k.slot("face", k.define("face", "#fbfaf7", "paint"))
      const dark = k.slot("second", k.define("second", "#26282a", "paint"))
      const wall = D < W * 0.5
      const z = wall ? -D / 2 + D * 0.4 : 0
      const pts = outline(s.shape ?? "round", W, H)
      const t = Math.max(1.6, wall ? D * 0.8 : D * 0.6)
      k.prism("case", "Clock case", body, pts, t, [0, H / 2, z])
      k.prism(
        "face",
        "Clock face",
        face,
        ring(pts, clamp(s.frame ?? 1.4, 0.5, W * 0.12)),
        0.3,
        [0, H / 2, z + t / 2 + 0.1]
      )
      const f = z + t / 2 + 0.4
      const r = Math.min(W, H) / 2
      for (const i of range(12)) {
        const a = (i / 12) * Math.PI * 2
        k.put(
          "mark",
          "Hour mark",
          dark,
          { t: "box", s: [r * (i % 3 ? 0.025 : 0.05), r * 0.13, 0.12] },
          [Math.sin(a) * r * 0.74, H / 2 + Math.cos(a) * r * 0.74, f],
          [0, 0, (-a * 180) / Math.PI]
        )
      }
      for (const [a, l] of [
        [-0.98, 0.42],
        [1.05, 0.62],
      ])
        k.put(
          "hand",
          "Clock hand",
          dark,
          { t: "box", s: [r * 0.05, r * l, 0.16] },
          [
            (Math.sin(a) * r * l) / 2,
            H / 2 + (Math.cos(a) * r * l) / 2,
            f + 0.2,
          ],
          [0, 0, (-a * 180) / Math.PI]
        )
      break
    }
    case "frame": {
      const cols = n > 3 ? Math.ceil(n / 2) : n
      const rows = n > 3 ? 2 : 1
      const [cw, ch] = [W / cols, H / rows]
      const f = clamp(s.frame ?? 2, 0.3, Math.min(cw, ch) * 0.2)
      const t = clamp(D, 1, 5)
      for (const i of range(n)) {
        const x = -W / 2 + cw * ((i % cols) + 0.5)
        const y = H - ch * (Math.floor(i / cols) + 1)
        const [w, h] = [cw - (n > 1 ? 1.6 : 0), ch - (n > 1 ? 1.6 : 0)]
        k.box("frame", "Frame", body, [w, h, t], [x, y, -D / 2 + t / 2], {
          r: 0.2,
        })
        const art = k.slot("art", k.define("art", "#efe9dd", "paper"))
        k.box(
          "art",
          "Picture",
          art,
          [w - f * 2, h - f * 2, 0.2],
          [x, y + f, -D / 2 + t]
        )
        const ink = k.slot("second", k.derive("second", "art", -0.4))
        const accent = k.slot("third", "second")
        const m = Math.min(w, h) - f * 2
        if (m > 12) {
          k.prism(
            "motif",
            "Picture motif",
            ink,
            pebble(m * 0.6, m * 0.54, 24, 0.3),
            0.12,
            [x - m * 0.06, y + h * 0.44, -D / 2 + t + 0.16]
          )
          k.prism(
            "motif",
            "Picture motif",
            accent,
            pebble(m * 0.32, m * 0.3, 20, 0.8),
            0.12,
            [x + m * 0.16, y + h * 0.62, -D / 2 + t + 0.24]
          )
        }
      }
      break
    }
    case "wreath":
      k.leaves(
        "wreath",
        "Wreath",
        k.slot("leaf", "body"),
        "bush",
        90,
        [W, Math.min(D, 12), W],
        [0, 0, 0],
        5
      )
      break
    case "books":
      for (const i of range(5))
        k.box(
          "book",
          "Book",
          i % 2 ? body : second,
          [W * (0.96 - i * 0.05), H / 5 - 0.2, D * (0.96 - (i % 3) * 0.05)],
          [i % 2 ? 0.8 : -0.6, (H / 5) * i, 0]
        )
      break
    case "basket":
    case "box": {
      const box = s.shape !== "round" && s.shape !== "oval"
      const t = s.kind === "basket" ? 1.2 : 0.8
      if (box) {
        const h = s.lid ? H * 0.88 : H
        for (const z of [-D / 2 + t / 2, D / 2 - t / 2])
          k.box("side", "Side", body, [W, h, t], [0, 0, z])
        for (const x of [-W / 2 + t / 2, W / 2 - t / 2])
          k.box("end", "End", body, [t, h, D - t * 2], [x, 0, 0])
        k.box("floor", "Bottom", body, [W - t * 2, 0.8, D - t * 2], [0, 0, 0])
        if (s.lid)
          k.box(
            "lid",
            "Lid",
            second,
            [W + 0.6, H * 0.13, D + 0.6],
            [0, H * 0.87, 0],
            { r: 0.4 }
          )
        if (s.handles)
          for (const x of [-W / 2, W / 2])
            k.box(
              "grip",
              "Grip",
              k.define("gap", "#2b2a28", "rubber"),
              [0.2, 2.4, Math.min(11, D * 0.4)],
              [x, h * 0.72, 0]
            )
      } else {
        const r = Math.min(W, D) / 2
        k.lathe(
          "basket",
          "Basket",
          body,
          [
            [0, 0],
            [r * 0.82, 0],
            [r * 0.96, H * 0.4],
            [r, H * 0.96],
            [r * 0.9, H],
            [r * 0.86, H * 0.3],
            [0, 1.6],
          ],
          [0, 0, 0]
        )
        if (s.handles)
          for (const x of [-1, 1])
            k.tube(
              "handle",
              "Handle",
              second,
              [
                [x * r * 0.96, H * 0.8, -r * 0.24],
                [x * r * 1.02, H + 3, -r * 0.2],
                [x * r * 1.02, H + 3, r * 0.2],
                [x * r * 0.96, H * 0.8, r * 0.24],
              ],
              0.6,
              3
            )
      }
      break
    }
    case "speaker": {
      k.box("speaker", "Speaker body", body, [W, H, D], [0, 0, 0], {
        r: Math.min(2, W * 0.1),
      })
      const grill = k.slot("second", k.define("second", "#303234", "fabric"))
      k.box(
        "grille",
        "Speaker grille",
        grill,
        [W - 1.6, H - 1.6, 0.6],
        [0, 0.8, D / 2 + 0.1]
      )
      if (H > W * 1.1)
        k.put(
          "tweeter",
          "Tweeter",
          k.define("steel", "#8d9194", "metal"),
          { t: "cyl", r: W * 0.24, h: 0.6 },
          [0, H * 0.34, D / 2 + 0.5],
          [90, 0, 0]
        )
      break
    }
    case "shark": {
      const back = body
      const belly = k.slot("second", k.define("second", "#f2f3f3", "fur"))
      const r = Math.min(H * 0.42, D * 0.42)
      k.put(
        "body",
        "Shark body",
        back,
        { t: "pad", s: [W * 0.8, r * 2, r * 1.9], r: r * 0.95, puff: 2 },
        [W * 0.04, r, 0]
      )
      k.put(
        "belly",
        "Shark belly",
        belly,
        { t: "pad", s: [W * 0.62, r * 0.9, r * 1.6], r: r * 0.44 },
        [W * 0.08, r * 0.5, 0]
      )
      k.prism(
        "tail",
        "Tail fin",
        back,
        [
          [0, 0],
          [-W * 0.17, H * 0.36],
          [-W * 0.1, 0],
          [-W * 0.15, -H * 0.26],
        ],
        r * 0.24,
        [-W * 0.34, r * 1.1, 0]
      )
      k.prism(
        "fin",
        "Dorsal fin",
        back,
        [
          [-W * 0.07, 0],
          [W * 0.09, 0],
          [-W * 0.06, H * 0.4],
        ],
        r * 0.22,
        [0, r * 1.8, 0]
      )
      for (const side of [-1, 1])
        k.put(
          "side-fin",
          "Side fin",
          back,
          { t: "pad", s: [W * 0.13, r * 0.2, r * 1.5], r: r * 0.09 },
          [W * 0.14, r * 0.7, side * r * 1.4],
          [side * 24, 0, 0]
        )
      for (const side of [-1, 1])
        k.put(
          "eye",
          "Eye",
          k.define("gap", "#232426", "rubber"),
          { t: "pad", s: [1.6, 1.6, 0.8], r: 0.38 },
          [W * 0.34, r * 1.3, side * r * 0.82]
        )
      break
    }
    case "bear":
    case "toy": {
      const r = Math.min(W, D, H * 0.6) / 2
      const ball = (
        id: string,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        mat = body
      ) =>
        k.put(
          id,
          id,
          mat,
          { t: "pad", s: [w, h, w * 0.94], r: Math.min(w, h) * 0.47 },
          [x, y, z]
        )
      ball("body", 0, H * 0.3, 0, r * 1.7, H * 0.56)
      ball("head", 0, H * 0.72, r * 0.12, r * 1.34, H * 0.42)
      for (const side of [-1, 1]) {
        ball("ear", side * r * 0.5, H * 0.93, 0, r * 0.42, H * 0.12)
        ball("arm", side * r * 0.9, H * 0.42, r * 0.24, r * 0.5, H * 0.3)
        ball("leg", side * r * 0.52, H * 0.1, r * 0.7, r * 0.62, H * 0.2)
        ball(
          "eye",
          side * r * 0.24,
          H * 0.76,
          r * 0.74,
          r * 0.1,
          r * 0.1,
          k.define("gap", "#232426", "rubber")
        )
      }
      ball("nose", 0, H * 0.68, r * 0.74, r * 0.42, H * 0.11, second)
      break
    }
    default: {
      k.pad(
        "base",
        "Figure base",
        body,
        [W * 0.7, H * 0.1, D * 0.7],
        [0, 0, 0],
        { r: 1 }
      )
      k.lathe(
        "figure",
        "Figure",
        body,
        [
          [W * 0.2, H * 0.1],
          [W * 0.34, H * 0.34],
          [W * 0.2, H * 0.58],
          [W * 0.26, H * 0.78],
          [W * 0.12, H * 0.96],
          [0, H],
        ],
        [0, 0, 0]
      )
    }
  }
}

export const RACKS = [
  "stand",
  "rail",
  "dryer",
  "hooks",
  "shoe",
  "wine",
  "ladder",
  "steps",
] as const
export interface RackSpec {
  family: "rack"
  kind: (typeof RACKS)[number]
  hooks?: number
  tiers?: number
  casters?: boolean
  round?: boolean
}

export function buildRack(k: Kit, s: RackSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const metal = ["metal", "chrome"].includes(k.mats[body].k)
  const r = clamp(Math.min(W, D) * 0.03, 0.9, metal ? 1.3 : 2.2)
  if (s.kind === "steps") {
    const n = clamp(Math.round(s.tiers ?? 2), 1, 6)
    const lw = clamp(W * 0.08, metal ? 1.8 : 2.6, 4.4)
    const [wide, slim] = [W / 2 - lw / 2, W * (n > 1 ? 0.4 : 0.42) - lw / 2]
    const xAt = (y: number) => wide + ((slim - wide) * y) / H
    const deep = D * (n > 1 ? 0.5 : 0.84)
    const back = -D / 2 + D * (n > 1 ? 0.1 : 0.08)
    const zAt = (y: number) =>
      D / 2 - lw / 2 + ((back + deep - lw - D / 2) * y) / H
    const tread = k.slot("shelf", "body")
    for (const side of [-1, 1]) {
      k.beam(
        "front-leg",
        "Front leg",
        body,
        [side * xAt(0), 0, zAt(0)],
        [side * xAt(H - 2), H - 2, zAt(H - 2)],
        lw * 0.7,
        lw
      )
      k.beam(
        "rear-leg",
        "Rear leg",
        body,
        [side * xAt(0), 0, -D / 2 + lw / 2],
        [side * xAt(H - 2), H - 2, back + lw / 2],
        lw * 0.7,
        lw
      )
      for (const i of range(n - 1)) {
        const y = (H * (i + 1)) / n - 4
        k.beam(
          "side-rail",
          "Side rail",
          body,
          [side * xAt(y), y, zAt(y) - lw / 2],
          [side * xAt(y), y, -D / 2 + lw + (back + D / 2) * (y / H)],
          lw * 0.5,
          lw * 0.9
        )
      }
    }
    for (const i of range(n)) {
      const y = (H * (i + 1)) / n
      const top = i === n - 1
      const depth = top ? deep : Math.min(D * 0.44, 24)
      k.box(
        "step",
        top ? "Top step" : "Step",
        tread,
        [xAt(y) * 2 + lw + (top ? 1.4 : 2.6), 2, depth],
        [0, y - 2, top ? back + deep / 2 : zAt(y) + lw * 0.8 - depth / 2]
      )
    }
    return
  }
  if (s.kind === "stand") {
    const base = Math.min(W, D) / 2
    if (s.round) k.cyl("base", "Base", body, base * 0.8, 2.4, [0, 0, 0])
    else
      for (const i of range(4)) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4
        k.tube(
          "foot",
          "Foot",
          body,
          [
            [Math.sin(a) * base * 0.94, 0.9, Math.cos(a) * base * 0.94],
            [Math.sin(a) * base * 0.3, H * 0.09, Math.cos(a) * base * 0.3],
            [0, H * 0.16, 0],
          ],
          r,
          8
        )
      }
    k.rod("pole", "Pole", body, [0, 1, 0], [0, H - 1, 0], r * 1.25)
    const n = clamp(Math.round(s.hooks ?? 6), 3, 12)
    for (const i of range(n)) {
      const a = (i / n) * Math.PI * 2
      const y = i % 2 ? H * 0.82 : H * 0.94
      const reach = base * (i % 2 ? 0.66 : 0.8)
      k.tube(
        "hook",
        "Hook",
        body,
        [
          [0, y - 5, 0],
          [Math.sin(a) * reach, y - 3, Math.cos(a) * reach],
          [Math.sin(a) * reach * 1.06, y + 4, Math.cos(a) * reach * 1.06],
        ],
        r * 0.7,
        4
      )
    }
    return
  }
  if (s.kind === "hooks") {
    const second = k.slot("second", k.define("second", "#8c8f92", "metal"))
    k.box(
      "board",
      "Back board",
      body,
      [W, Math.min(H, 9), 1.8],
      [0, H - Math.min(H, 9), -D / 2 + 0.9]
    )
    if (s.tiers) k.box("shelf", "Hat shelf", body, [W, 1.8, D], [0, H - 1.8, 0])
    const n = clamp(Math.round(s.hooks ?? 5), 2, 12)
    for (const x of spread(n, -W / 2 + W / (n * 2), W / 2 - W / (n * 2)))
      k.tube(
        "hook",
        "Hook",
        second,
        [
          [x, H - 5, -D / 2 + 1.8],
          [x, H - 9, -D / 2 + 3.4],
          [x, H - 9, -D / 2 + 6],
          [x, H - 5.4, -D / 2 + 7],
        ],
        0.55,
        1.6
      )
    return
  }
  if (s.kind === "ladder") {
    for (const x of [-W / 2 + r, W / 2 - r])
      k.rod("rail", "Side rail", body, [x, 0, D / 2 - r], [x, H, -D / 2 + r], r)
    const n = clamp(Math.round(s.tiers ?? 5), 3, 8)
    for (const i of range(n)) {
      const t = (i + 0.6) / n
      k.rod(
        "rung",
        "Rung",
        body,
        [-W / 2 + r, H * t, D / 2 - r - (D - r * 2) * t],
        [W / 2 - r, H * t, D / 2 - r - (D - r * 2) * t],
        r * 0.8
      )
    }
    return
  }
  if (s.kind === "dryer") {
    const top = H * 0.96
    for (const z of [-D * 0.3, D * 0.3])
      for (const dir of [-1, 1])
        k.rod(
          "leg",
          "Folding leg",
          body,
          [dir * W * 0.32, 0.8, z],
          [-dir * W * 0.26, top, z],
          r
        )
    const n = 9
    for (const z of spread(n, -D / 2 + 2, D / 2 - 2))
      k.rod(
        "bar",
        "Drying bar",
        body,
        [-W / 2 + 1, top, z],
        [W / 2 - 1, top, z],
        0.45
      )
    for (const x of [-W / 2 + 1, W / 2 - 1])
      k.rod(
        "frame",
        "Frame",
        body,
        [x, top, -D / 2 + 1],
        [x, top, D / 2 - 1],
        r * 0.8
      )
    return
  }
  if (s.kind === "shoe" || s.kind === "wine") {
    const n = clamp(Math.round(s.tiers ?? 2), 1, 6)
    for (const x of [-W / 2 + r, W / 2 - r])
      for (const z of [-D / 2 + r, D / 2 - r])
        k.rod("post", "Post", body, [x, 0, z], [x, H, z], r)
    for (const x of [-W / 2 + r, W / 2 - r])
      k.rod(
        "end",
        "End rail",
        body,
        [x, H - r, -D / 2 + r],
        [x, H - r, D / 2 - r],
        r
      )
    const shelf = k.slot("shelf", "body")
    for (const y of spread(n, H * 0.16, n > 1 ? H * 0.84 : H * 0.5))
      for (const z of spread(5, -D / 2 + 2.4, D / 2 - 2.4))
        k.rod(
          "bar",
          "Shelf bar",
          shelf,
          [-W / 2 + r, y + z * 0.12, z],
          [W / 2 - r, y + z * 0.12, z],
          0.6
        )
    return
  }
  const low = s.casters ? 6 : 0
  for (const x of [-W / 2 + r, W / 2 - r]) {
    k.rod(
      "foot",
      "Foot",
      body,
      [x, low + r, -D / 2 + r],
      [x, low + r, D / 2 - r],
      r
    )
    k.rod("post", "Post", body, [x, low + r, 0], [x, H - r, 0], r)
    if (s.casters) for (const z of [-D / 2 + 2, D / 2 - 2]) wheel(k, x, z, low)
  }
  k.rod(
    "rail",
    "Clothes rail",
    body,
    [-W / 2, H - r, 0],
    [W / 2, H - r, 0],
    r * 1.1
  )
  const shelf = k.slot("shelf", "body")
  for (const y of spread(
    clamp(Math.round(s.tiers ?? 0), 0, 3),
    low + 12,
    low + 34
  ).slice(0, s.tiers ?? 0))
    k.box("shelf", "Shelf", shelf, [W - r * 2, 1.4, D * 0.8], [0, y, 0])
}

export const BINS = ["round", "square", "oval"] as const
export interface BinSpec {
  family: "bin"
  shape: (typeof BINS)[number]
  taper?: number
  lid?: "none" | "pedal" | "flap" | "dome"
  handles?: boolean
  legs?: number
}

export function buildBin(k: Kit, s: BinSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const lidMat = k.slot("lid", "body")
  const f = 1 - clamp(s.taper ?? 0, 0, 0.4)
  const lift = clamp(s.legs ?? 0, 0, H * 0.4)
  const lidH =
    s.lid === "none" || !s.lid
      ? 0
      : s.lid === "dome"
        ? H * 0.2
        : Math.min(5, H * 0.1)
  const h = H - lidH - lift
  if (lift)
    for (const x of [-W * 0.4, W * 0.4])
      for (const z of [-D * 0.4, D * 0.4])
        leg(k, k.slot("legs", "body"), "round", x, z, lift, 2.4)
  if (s.shape === "square") {
    const t = 0.9
    if (lidH) k.box("bin", "Bin", body, [W, h, D], [0, lift, 0], { r: 1.4 })
    else {
      for (const z of [-D / 2 + t / 2, D / 2 - t / 2])
        k.box("side", "Side", body, [W, h, t], [0, lift, z])
      for (const x of [-W / 2 + t / 2, W / 2 - t / 2])
        k.box("end", "End", body, [t, h, D - t * 2], [x, lift, 0])
      k.box("floor", "Bottom", body, [W - 2, 1, D - 2], [0, lift, 0])
    }
    if (lidH)
      k.box("lid", "Lid", lidMat, [W, lidH, D], [0, H - lidH, 0], { r: 1.2 })
  } else {
    const r = Math.min(W, D) / 2
    const wide = W / D > 1.2 || s.shape === "oval"
    if (wide) {
      const pts = ellipse(W, D, 32)
      k.prism(
        "bin",
        "Bin",
        body,
        pts,
        h,
        [0, lift + h / 2, 0],
        [-90, 0, 0],
        true
      )
      if (lidH)
        k.prism(
          "lid",
          "Lid",
          lidMat,
          pts,
          lidH,
          [0, H - lidH / 2, 0],
          [-90, 0, 0],
          true
        )
      else
        k.prism(
          "opening",
          "Opening",
          k.derive("dark", "body", -0.5),
          ellipse(W - 3, D - 3, 32),
          0.2,
          [0, lift + h + 0.1, 0],
          [-90, 0, 0]
        )
    } else {
      k.lathe(
        "bin",
        "Bin",
        body,
        lidH
          ? [
              [0, 0],
              [r * f, 0],
              [r, h],
              [0, h],
            ]
          : [
              [0, 0],
              [r * f, 0],
              [r, h],
              [r - 0.9, h],
              [r * f - 0.6, 2],
              [0, 2],
            ],
        [0, lift, 0]
      )
      if (lidH)
        k.lathe(
          "lid",
          "Lid",
          lidMat,
          s.lid === "dome"
            ? [
                [r, 0],
                [r * 0.96, lidH * 0.4],
                [r * 0.7, lidH * 0.84],
                [0, lidH],
              ]
            : [
                [r * 1.01, 0],
                [r * 1.01, lidH * 0.6],
                [r * 0.9, lidH],
                [0, lidH],
              ],
          [0, H - lidH, 0]
        )
    }
  }
  if (s.lid === "pedal")
    k.box(
      "pedal",
      "Pedal",
      k.define("caster", "#3b3b3d", "rubber"),
      [7, 1.2, 5],
      [0, 0.6, D / 2 + 1.4]
    )
  if (s.handles)
    for (const x of [-1, 1])
      k.tube(
        "handle",
        "Handle",
        k.slot("handle", "body"),
        [
          [x * W * 0.49, H * 0.84, -5],
          [x * W * 0.53, H * 0.95, -5],
          [x * W * 0.53, H * 0.95, 5],
          [x * W * 0.49, H * 0.84, 5],
        ],
        0.8,
        2.4
      )
}

export const SOFTS = [
  "cushion",
  "curtain",
  "roller",
  "venetian",
  "roman",
  "pouf",
  "beanbag",
  "tent",
  "parasol",
  "hanging-parasol",
  "hammock",
] as const
export interface SoftSpec {
  family: "soft"
  kind: (typeof SOFTS)[number]
  stripes?: number
  sheer?: boolean
  legs?: number
  ring?: boolean
  bare?: boolean
}

export function buildSoft(k: Kit, s: SoftSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const second = k.slot("second", "body")
  switch (s.kind) {
    case "cushion": {
      const t = clamp(D, 9, 18)
      k.put(
        "cushion",
        "Cushion",
        body,
        { t: "pad", s: [W, H, t], r: t * 0.48, puff: 2.2 },
        [0, H / 2, 0],
        [-12, 0, 0]
      )
      const n = clamp(Math.round(s.stripes ?? 0), 0, 9)
      if (n)
        for (const x of spread(n, -W * 0.34, W * 0.34))
          k.put(
            "stripe",
            "Stripe",
            second,
            { t: "box", s: [(W * 0.36) / n, H * 0.78, 0.3] },
            [x, H / 2, t * 0.5 + 1.9],
            [-12, 0, 0]
          )
      return
    }
    case "curtain": {
      const pole = k.slot("pole", k.define("pole", "#3c3d3f", "metal"))
      k.rod(
        "pole",
        "Curtain rod",
        pole,
        [-W / 2 - 5, H - 2, 0],
        [W / 2 + 5, H - 2, 0],
        1.2
      )
      for (const x of [-W / 2 - 6, W / 2 + 6])
        k.put("finial", "Finial", pole, { t: "pad", s: [4, 4, 4], r: 1.9 }, [
          x,
          H - 2,
          0,
        ])
      const panel = W * 0.27
      const folds = clamp(Math.round(panel / 7), 4, 12)
      for (const side of [-1, 1]) {
        const cx = side * (W / 2 - panel / 2)
        const pts: V2[] = []
        const back: V2[] = []
        for (const i of range(folds * 4 + 1)) {
          const t = i / (folds * 4)
          const z = Math.sin(t * folds * Math.PI * 2) * 3.1
          pts.push([cx - panel / 2 + panel * t, z + 0.35])
          back.unshift([cx - panel / 2 + panel * t, z - 0.35])
        }
        k.prism(
          "curtain",
          side < 0 ? "Left curtain" : "Right curtain",
          body,
          [...pts, ...back],
          H - 6,
          [0, (H - 6) / 2 + 1, 0],
          [-90, 0, 0],
          true
        )
      }
      return
    }
    case "roller":
    case "roman": {
      k.put(
        "tube",
        "Roller",
        second,
        { t: "cyl", r: 2.4, h: W, n: 18 },
        [0, H - 2.6, 0],
        [0, 0, 90]
      )
      const drop = H * 0.46
      if (s.kind === "roman")
        for (const i of range(4))
          k.pad(
            "fold",
            "Fold",
            body,
            [W - 2, drop / 4 + 0.6, 2.4],
            [0, H - 3 - (drop / 4) * (i + 1), 0.6],
            { r: 1 }
          )
      else
        k.box(
          "fabric",
          "Blind fabric",
          body,
          [W - 3, drop, 0.35],
          [0, H - 3 - drop, 1.6]
        )
      k.box(
        "bar",
        "Bottom bar",
        second,
        [W - 3, 1.8, 1.2],
        [0, H - 3 - drop - 1.4, 1.6]
      )
      return
    }
    case "venetian": {
      k.box("head", "Head rail", second, [W, 4, 4], [0, H - 4, 0])
      const n = clamp(Math.round(H / 7), 8, 30)
      for (const y of spread(n, 2, H - 7))
        k.box("slat", "Blind slat", body, [W - 1, 0.3, 4.4], [0, y, 0], {
          rot: [28, 0, 0],
        })
      return
    }
    case "pouf":
    case "beanbag": {
      const bag = s.kind === "beanbag"
      const lift = bag ? 0 : clamp(s.legs ?? 0, 0, H * 0.6)
      const high = H - lift
      if (lift) {
        const legMat = k.slot("legs", k.define("legs", "#2b2b2d", "metal"))
        const wood = k.mats[legMat].k === "wood"
        const [r, reach] = [wood ? 2.4 : 1, W * (wood ? 0.34 : 0.4)]
        for (const i of range(4)) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4
          k.rod(
            "leg",
            "Leg",
            legMat,
            [Math.sin(a) * reach, 0.4, Math.cos(a) * reach],
            [Math.sin(a) * reach, lift + 2, Math.cos(a) * reach],
            r
          )
        }
        if (s.ring)
          k.tube(
            "ring",
            "Foot ring",
            legMat,
            range(28).map((i): V3 => {
              const a = (i / 28) * Math.PI * 2
              return [Math.sin(a) * reach, 1, Math.cos(a) * reach]
            }),
            1,
            0,
            true
          )
      }
      k.lathe(
        "pouf",
        bag ? "Bean bag" : "Pouf",
        body,
        bag
          ? [
              [0, 0],
              [W * 0.42, 0],
              [W * 0.5, H * 0.22],
              [W * 0.44, H * 0.5],
              [W * 0.28, H * 0.78],
              [W * 0.12, H * 0.94],
              [0, H],
            ]
          : [
              [0, 0],
              [W * 0.45, 0],
              [W * 0.49, high * 0.14],
              [W * 0.5, high * 0.5],
              [W * 0.49, high * 0.86],
              [W * 0.45, high * 0.98],
              [0, high],
            ],
        [0, lift, 0]
      )
      k.seat = { y: H, w: W, d: D, z: 0 }
      return
    }
    case "tent": {
      const pole = k.slot("pole", k.define("pole", "#d9b98a", "wood"))
      const peak: V3 = [0, H * 0.92, 0]
      const feet: V3[] = [
        [-W / 2 + 2, 0, -D / 2 + 2],
        [W / 2 - 2, 0, -D / 2 + 2],
        [W / 2 - 2, 0, D / 2 - 2],
        [-W / 2 + 2, 0, D / 2 - 2],
      ]
      for (const f of feet)
        k.rod(
          "pole",
          "Tent pole",
          pole,
          f,
          [f[0] * -0.06, H, f[2] * -0.06],
          1.2
        )
      k.put(
        "tent",
        "Tent fabric",
        body,
        { t: "cyl", r: Math.min(W, D) * 0.68, r2: 3, h: peak[1], n: 4 },
        [0, peak[1] / 2, 0]
      )
      const door = k.derive("dark", "body", -0.5)
      k.put(
        "door",
        "Tent opening",
        door,
        {
          t: "prism",
          pts: [
            [-W * 0.2, 0],
            [W * 0.2, 0],
            [0, H * 0.62],
          ],
          d: 0.6,
        },
        [0, 0.4, D / 2 - 3.2],
        [(-Math.atan2(D / 2 - 4, peak[1]) * 180) / Math.PI, 0, 0]
      )
      return
    }
    case "parasol":
    case "hanging-parasol": {
      const pole = k.slot("pole", k.define("pole", "#5c5f62", "metal"))
      const hang = s.kind === "hanging-parasol"
      const r = Math.min(W, D) / 2
      const top = H * 0.98
      const cx = hang ? W * 0.02 : 0
      if (Math.max(W, D) / Math.min(W, D) > 1.15) {
        const rise = H * 0.09
        for (const side of [-1, 1])
          k.prism(
            "canopy",
            "Canopy",
            body,
            [
              [-D / 2, 0],
              [D / 2, 0],
              [0, rise],
            ],
            W / 2,
            [side * (W / 4), top - rise, 0],
            [0, 90, 0]
          )
        for (const z of [-D / 2, D / 2])
          k.box(
            "valance",
            "Canopy edge",
            body,
            [W, 8, 0.8],
            [0, top - rise - 8, z]
          )
        for (const x of [-W / 2, W / 2])
          k.box(
            "valance",
            "Canopy edge",
            body,
            [0.8, 8, D],
            [x, top - rise - 8, 0]
          )
      } else {
        k.put(
          "canopy",
          "Canopy",
          body,
          { t: "cyl", r, r2: 2, h: H * 0.16, n: 8 },
          [cx, top - H * 0.08, 0]
        )
        k.put(
          "valance",
          "Canopy edge",
          body,
          { t: "cyl", r: r * 1.005, h: 6, n: 8 },
          [cx, top - H * 0.16 - 2, 0]
        )
      }
      if (hang) {
        const x = -W / 2 + 4
        k.rod("pole", "Side pole", pole, [x, 2, 0], [x, H * 0.92, 0], 3)
        k.tube(
          "arm",
          "Arm",
          pole,
          [
            [x, H * 0.62, 0],
            [cx - r * 0.3, H * 0.98, 0],
            [cx, H, 0],
          ],
          1.8,
          30
        )
        for (const a of [45, 135])
          k.box(
            "base",
            "Cross base",
            k.slot("base", "pole"),
            [96, 5, 8],
            [x + 8, 0, 0],
            { rot: [0, a, 0] }
          )
      } else {
        k.rod("pole", "Pole", pole, [0, 0.2, 0], [0, H, 0], 1.9)
        if (!s.bare)
          k.cyl(
            "base",
            "Umbrella base",
            k.slot("base", "pole"),
            Math.min(24, r * 0.4),
            5,
            [0, 0, 0]
          )
      }
      return
    }
    case "hammock": {
      const pole = k.slot("pole", k.define("pole", "#5c5f62", "metal"))
      k.rod("base", "Stand base", pole, [-W * 0.34, 2, 0], [W * 0.34, 2, 0], 2)
      for (const side of [-1, 1]) {
        k.rod(
          "arm",
          "Stand arm",
          pole,
          [side * W * 0.34, 2, 0],
          [side * W * 0.49, H, 0],
          2
        )
        k.rod(
          "foot",
          "Foot",
          pole,
          [side * W * 0.34, 2, -D / 2 + 3],
          [side * W * 0.34, 2, D / 2 - 3],
          2
        )
      }
      k.within(
        [0, 0, 0],
        "",
        () =>
          k.shell(
            "hammock",
            "Hammock",
            body,
            [
              [W * 0.45, H * 0.92],
              [W * 0.24, H * 0.42],
              [0, H * 0.28],
              [-W * 0.24, H * 0.42],
              [-W * 0.45, H * 0.92],
            ],
            [8, D * 0.62, D * 0.8, D * 0.62, 8],
            [0, 6, 10, 6, 0],
            0.8
          ),
        90
      )
      return
    }
  }
}

export const APPLIANCES = [
  "fridge",
  "range",
  "cooktop",
  "oven",
  "hood",
  "hood-slim",
  "microwave",
  "dishwasher",
  "washer",
  "washer-dryer",
  "sink",
  "grill",
  "fireplace",
] as const
export interface ApplianceSpec {
  family: "appliance"
  kind: (typeof APPLIANCES)[number]
  doors?: "single" | "top-freezer" | "bottom-freezer" | "french" | "side"
  bowls?: number
  burners?: number
}

export function buildAppliance(k: Kit, s: ApplianceSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const steel = k.slot("handle", k.define("handle", "#a9adb0", "metal"))
  const dark = k.define("glass-dark", "#1f2123", "screen")
  const zf = D / 2
  const panel = (
    id: string,
    label: string,
    mat: string,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    t = 2.4
  ) =>
    k.box(
      id,
      label,
      mat,
      [x1 - x0 - 0.5, y1 - y0 - 0.5, t],
      [(x0 + x1) / 2, y0 + 0.25, zf - t / 2]
    )
  const bar = (a: V3, b: V3) => k.rod("handle", "Handle", steel, a, b, 0.9)
  switch (s.kind) {
    case "fridge": {
      k.box(
        "cabinet",
        "Fridge cabinet",
        k.derive("side", "body", -0.06),
        [W, H - 2, D - 2.8],
        [0, 2, -1.4]
      )
      const split =
        s.doors === "bottom-freezer" || s.doors === "french"
          ? H * 0.36
          : s.doors === "top-freezer"
            ? H * 0.68
            : 0
      const z = zf + 3
      const door = (
        id: string,
        x0: number,
        x1: number,
        y0: number,
        y1: number,
        hx: number,
        v: boolean
      ) =>
        k.group(
          id,
          v
            ? {
                t: "hinge",
                axis: "y",
                pivot: [hx > (x0 + x1) / 2 ? x0 : x1, 0, zf - 2.6],
                angle: hx > (x0 + x1) / 2 ? -100 : 100,
              }
            : { t: "slide", by: [0, 0, D * 0.5] },
          () => {
            panel("door", "Fridge door", body, x0, x1, y0, y1, 2.6)
            if (v)
              bar(
                [hx, y0 + (y1 - y0) * 0.24, z],
                [hx, y0 + (y1 - y0) * 0.72, z]
              )
            else bar([x0 + 8, y1 - 6, z], [x1 - 8, y1 - 6, z])
          }
        )
      const [l, r] = [-W / 2, W / 2]
      if (s.doors === "french" || s.doors === "side") {
        door("door-1", l, 0, split || 3, H, -4, true)
        door("door-2", 0, r, split || 3, H, 4, true)
        if (split) door("drawer-1", l, r, 3, split, 0, false)
      } else if (split) {
        door("door-1", l, r, split, H, r - 5, true)
        door("door-2", l, r, 3, split, r - 5, s.doors !== "bottom-freezer")
      } else door("door-1", l, r, 3, H, r - 5, true)
      return
    }
    case "range":
    case "cooktop":
    case "sink": {
      const top = H - 3
      const cab = k.slot(
        "cabinet",
        s.kind === "range" ? "body" : k.define("cabinet", "#f1efeb", "paint")
      )
      k.box(
        "carcass",
        s.kind === "range" ? "Range body" : "Base cabinet",
        cab,
        [W, top - 8, D - 2.4],
        [0, 8, -1.2]
      )
      k.box(
        "toekick",
        "Toekick",
        k.define("dark", "#3a3a3a", "paint"),
        [W - 2, 8, D - 8],
        [0, 0, -2]
      )
      if (s.kind === "range") {
        k.box("top", "Hob", dark, [W, 3, D], [0, top, 0])
        k.box(
          "panel",
          "Control panel",
          body,
          [W, 10, 2.6],
          [0, top - 11, zf - 1.3]
        )
        for (const x of spread(5, -W * 0.36, W * 0.36))
          k.put(
            "knob",
            "Knob",
            steel,
            { t: "cyl", r: 1.7, h: 2.2, n: 14 },
            [x, top - 6, zf + 1],
            [90, 0, 0]
          )
        k.group(
          "door-1",
          { t: "hinge", axis: "x", pivot: [0, 22, zf - 2.4], angle: 80 },
          () => {
            panel(
              "oven-door",
              "Oven door",
              body,
              -W / 2,
              W / 2,
              22,
              top - 12,
              2.6
            )
            k.box(
              "oven-glass",
              "Oven window",
              dark,
              [W * 0.72, (top - 40) * 0.56, 0.4],
              [0, 30, zf + 0.2]
            )
            bar([-W * 0.38, top - 16, zf + 3.4], [W * 0.38, top - 16, zf + 3.4])
          }
        )
        panel("warming-drawer", "Drawer", body, -W / 2, W / 2, 9, 21.6, 2.4)
      } else {
        const worktop = k.slot(
          "worktop",
          k.define("worktop", "#c8a57c", "wood")
        )
        k.group(
          "door-1",
          { t: "hinge", axis: "y", pivot: [-W / 2, 0, zf - 2], angle: -100 },
          () => {
            panel("door", "Cabinet door", cab, -W / 2, 0, 8.6, top - 0.4, 1.9)
            handleOn(k, "bar", [-W / 2, 0, 8.6, top], zf, "door", "l")
          }
        )
        k.group(
          "door-2",
          { t: "hinge", axis: "y", pivot: [W / 2, 0, zf - 2], angle: 100 },
          () => {
            panel("door", "Cabinet door", cab, 0, W / 2, 8.6, top - 0.4, 1.9)
            handleOn(k, "bar", [0, W / 2, 8.6, top], zf, "door", "r")
          }
        )
        if (s.kind === "cooktop") {
          k.box("worktop", "Worktop", worktop, [W, 3, D], [0, top, 0])
          k.box("hob", "Cooktop", dark, [W * 0.92, 0.8, D * 0.82], [0, H, 0])
        } else {
          const bowls = clamp(Math.round(s.bowls ?? 1), 1, 2)
          const sinkMat = k.slot("body")
          const bw = W * 0.78
          const bd = D * 0.62
          const zz = D * 0.05
          const frontD = zf - (zz + bd / 2)
          const rearD = D - frontD - bd
          k.box(
            "worktop",
            "Worktop",
            worktop,
            [W, 3, frontD],
            [0, top, zf - frontD / 2]
          )
          k.box(
            "worktop",
            "Worktop",
            worktop,
            [W, 3, rearD],
            [0, top, -zf + rearD / 2]
          )
          for (const x of [-1, 1])
            k.box(
              "worktop",
              "Worktop",
              worktop,
              [(W - bw) / 2, 3, bd],
              [x * (bw / 2 + (W - bw) / 4), top, zz]
            )
          k.box(
            "bowl",
            "Sink bowl",
            k.derive("bowl", "body", -0.12),
            [bw, 0.6, bd],
            [0, top - 12, zz]
          )
          for (const z of [zz - bd / 2, zz + bd / 2])
            k.box(
              "bowl-side",
              "Sink wall",
              sinkMat,
              [bw, 15.4, 0.8],
              [0, top - 12, z]
            )
          for (const x of [-bw / 2, bw / 2])
            k.box(
              "bowl-side",
              "Sink wall",
              sinkMat,
              [0.8, 15.4, bd],
              [x, top - 12, zz]
            )
          if (bowls > 1)
            k.box(
              "bowl-divider",
              "Sink divider",
              sinkMat,
              [1.4, 14, bd],
              [0, top - 12, zz]
            )
          k.tube(
            "faucet",
            "Faucet",
            k.slot("faucet", k.define("faucet", "#c9ccce", "chrome")),
            [
              [0, H, -zf + 6],
              [0, H + 30, -zf + 6],
              [0, H + 30, zz],
              [0, H + 20, zz],
            ],
            1.2,
            9
          )
        }
      }
      if (s.kind !== "sink") {
        const n = clamp(Math.round(s.burners ?? 4), 2, 6)
        const cols = Math.ceil(n / 2)
        for (const x of spread(cols, -W * 0.27, W * 0.27))
          for (const z of [-D * 0.2, D * 0.18]) {
            const r = Math.min(9.5, W / (cols * 2.7))
            k.lathe(
              "burner",
              "Burner",
              k.define("ring", "#6b6f72", "metal"),
              [
                [r, 0],
                [r, 0.3],
                [r * 0.86, 0.3],
                [r * 0.86, 0],
              ],
              [x, H + (s.kind === "range" ? 0 : 0.8), z]
            )
          }
      }
      k.surface = { y: H, w: W, d: D, z: 0 }
      return
    }
    case "hood":
      k.put(
        "canopy",
        "Hood canopy",
        body,
        {
          t: "cyl",
          r: Math.min(W, D * 1.5) * 0.7,
          r2: Math.min(W, D) * 0.34,
          h: H * 0.24,
          n: 4,
        },
        [0, H * 0.12 + 4, 0]
      )
      k.box("lip", "Hood edge", body, [W, 4.4, D], [0, 0, 0])
      k.box(
        "chimney",
        "Chimney",
        body,
        [Math.min(W * 0.42, 28), H * 0.76, Math.min(D * 0.52, 26)],
        [0, H * 0.24, -D / 2 + Math.min(D * 0.52, 26) / 2]
      )
      return
    case "hood-slim":
      k.box("hood", "Hood body", body, [W, H, D], [0, 0, 0], { r: 0.8 })
      k.box("filter", "Filter", steel, [W * 0.86, 0.4, D * 0.7], [0, -0.3, 0])
      return
    case "oven":
    case "microwave":
    case "dishwasher": {
      k.box(
        "body",
        s.kind,
        k.derive("side", "body", -0.08),
        [W, H, D - 2.4],
        [0, 0, -1.2]
      )
      k.group(
        "door-1",
        {
          t: "hinge",
          axis: s.kind === "microwave" ? "y" : "x",
          pivot:
            s.kind === "microwave" ? [-W / 2, 0, zf - 2.4] : [0, 0, zf - 2.4],
          angle: s.kind === "microwave" ? -95 : 80,
        },
        () => {
          const w = s.kind === "microwave" ? W * 0.76 : W
          panel(
            "door",
            "Door",
            body,
            -W / 2,
            -W / 2 + w,
            0,
            s.kind === "dishwasher" ? H : H * (s.kind === "oven" ? 0.82 : 1),
            2.4
          )
          if (s.kind !== "dishwasher")
            k.box(
              "window",
              "Window",
              dark,
              [w * 0.8, H * 0.5, 0.4],
              [-W / 2 + w / 2, H * 0.18, zf + 0.2]
            )
          const y = s.kind === "oven" ? H * 0.74 : H * 0.9
          if (s.kind === "microwave")
            bar(
              [-W / 2 + w - 3, H * 0.2, zf + 2.6],
              [-W / 2 + w - 3, H * 0.8, zf + 2.6]
            )
          else bar([-W * 0.38, y, zf + 3], [W * 0.38, y, zf + 3])
        }
      )
      if (s.kind === "microwave")
        panel("controls", "Control panel", dark, W * 0.26, W / 2, 0, H, 2.4)
      if (s.kind === "oven")
        panel(
          "controls",
          "Control panel",
          dark,
          -W / 2,
          W / 2,
          H * 0.83,
          H,
          2.4
        )
      return
    }
    case "washer":
    case "washer-dryer": {
      const n = s.kind === "washer-dryer" ? 2 : 1
      const h = H / n
      for (const i of range(n)) {
        const y = i * h
        k.box(
          "drum-body",
          i ? "Dryer" : "Washing machine",
          body,
          [W, h - 0.8, D - 2],
          [0, y, -1],
          { r: 0.8 }
        )
        panel(
          "fascia",
          "Control panel",
          k.derive("side", "body", -0.05),
          -W / 2,
          W / 2,
          y + h * 0.84,
          y + h - 0.8,
          2
        )
        k.put(
          "dial",
          "Dial",
          steel,
          { t: "cyl", r: 2.6, h: 1.8, n: 18 },
          [W * 0.24, y + h * 0.915, zf + 0.6],
          [90, 0, 0]
        )
        k.put(
          "door-ring",
          "Door ring",
          steel,
          { t: "cyl", r: W * 0.33, h: 2.6, n: 30 },
          [0, y + h * 0.45, zf - 0.6],
          [90, 0, 0]
        )
        k.put(
          "door-glass",
          "Door glass",
          dark,
          { t: "cyl", r: W * 0.25, h: 0.8, n: 30 },
          [0, y + h * 0.45, zf + 1],
          [90, 0, 0]
        )
      }
      k.surface = { y: H, w: W, d: D, z: 0 }
      return
    }
    case "grill": {
      const mat = k.slot("frame", "body")
      const g = Math.min(W * 0.52, 70)
      for (const x of [-g / 2 + 3, g / 2 - 3])
        for (const z of [-D / 2 + 5, D / 2 - 5])
          k.box("leg", "Leg", mat, [3.4, H * 0.62, 3.4], [x, 0, z])
      k.box(
        "shelf",
        "Lower shelf",
        mat,
        [g - 4, 1.8, D * 0.78],
        [0, H * 0.13, 0]
      )
      k.box(
        "box",
        "Fire box",
        body,
        [g, H * 0.17, D * 0.82],
        [0, H * 0.58, 0],
        { r: 1 }
      )
      k.pad(
        "lid",
        "Grill lid",
        body,
        [g, H * 0.25, D * 0.82],
        [0, H * 0.75, 0],
        { r: 8 }
      )
      bar([-g * 0.3, H * 0.82, D * 0.45], [g * 0.3, H * 0.82, D * 0.45])
      const side = (W - g) / 2
      if (side > 9)
        for (const x of [-1, 1])
          k.box(
            "side-table",
            "Side table",
            k.slot("top", "body"),
            [side, 2.4, D * 0.7],
            [x * (g / 2 + side / 2), H * 0.72, 0]
          )
      for (const x of spread(
        clamp(Math.round(s.burners ?? 3), 2, 5),
        -g * 0.34,
        g * 0.34
      ))
        k.put(
          "knob",
          "Knob",
          steel,
          { t: "cyl", r: 2, h: 2.4, n: 14 },
          [x, H * 0.66, D * 0.42],
          [90, 0, 0]
        )
      return
    }
    case "fireplace":
      k.box("surround", "Surround", body, [W, H, D], [0, 0, 0])
      k.box(
        "firebox",
        "Fire box",
        dark,
        [W * 0.62, H * 0.58, 0.8],
        [0, H * 0.06, zf + 0.3]
      )
      k.light.push({ at: [0, H * 0.24, zf], spread: "all", power: 0.6 })
      return
  }
}

export const FIXTURES = [
  "tv",
  "monitor",
  "laptop",
  "toilet",
  "bathtub",
  "tub-alcove",
  "shower",
  "shower-round",
] as const
export interface FixtureSpec {
  family: "fixture"
  kind: (typeof FIXTURES)[number]
  legs?: "feet" | "centre" | "none"
}

export function buildFixture(k: Kit, s: FixtureSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const chrome = k.define("chrome", "#c9ccce", "chrome")
  switch (s.kind) {
    case "tv":
    case "monitor": {
      const screen = k.define("screen", "#14171b", "screen")
      const wall = s.legs === "none"
      const lift = wall ? 0 : H * (s.kind === "tv" ? 0.09 : 0.26)
      const z = wall ? -D / 2 + 2 : 0
      k.box("bezel", "Screen frame", body, [W, H - lift, 2.6], [0, lift, z], {
        r: 0.4,
      })
      k.box(
        "screen",
        "Screen",
        screen,
        [W - 1.6, H - lift - 1.8, 0.4],
        [0, lift + 0.9, z + 1.4]
      )
      if (s.legs === "centre" || s.kind === "monitor") {
        k.box(
          "neck",
          "Stand neck",
          body,
          [Math.max(4, W * 0.07), lift + 4, 2.4],
          [0, 0.6, z - 1.8]
        )
        k.box("foot", "Stand foot", body, [W * 0.34, 1.2, D], [0, 0, 0], {
          r: 0.4,
        })
      } else if (!wall)
        for (const x of [-W * 0.36, W * 0.36]) {
          k.box("foot", "Stand foot", body, [2.4, 1, D], [x, 0, 0])
          k.box("neck", "Stand leg", body, [2.4, lift + 1, 2.4], [x, 0.6, z])
        }
      return
    }
    case "laptop": {
      k.box("base", "Laptop base", body, [W, 1.6, D * 0.66], [0, 0, D * 0.17], {
        r: 0.3,
      })
      k.box(
        "keys",
        "Keyboard",
        k.define("keys", "#2a2c2f", "plastic"),
        [W * 0.86, 0.16, D * 0.3],
        [0, 1.6, D * 0.08]
      )
      k.put(
        "lid",
        "Laptop lid",
        body,
        { t: "box", s: [W, H, 0.8] },
        [0, 1 + H * 0.48, -D * 0.24],
        [-14, 0, 0]
      )
      k.put(
        "screen",
        "Screen",
        k.define("screen", "#20262e", "screen"),
        { t: "box", s: [W - 1.6, H - 2, 0.2] },
        [0, 1.4 + H * 0.48, -D * 0.24 + 0.6],
        [-14, 0, 0]
      )
      return
    }
    case "toilet": {
      const seatY = Math.min(41, H * 0.52)
      const tank = Math.min(17, D * 0.27)
      k.pad(
        "tank",
        "Cistern",
        body,
        [W, H - seatY + 6, tank],
        [0, seatY - 6, -D / 2 + tank / 2],
        { r: 2.6 }
      )
      k.box(
        "tank-lid",
        "Cistern lid",
        body,
        [W + 1, 3, tank + 1.4],
        [0, H - 3, -D / 2 + tank / 2],
        { r: 1 }
      )
      k.cyl("flush", "Flush button", chrome, 2, 0.8, [0, H, -D / 2 + tank / 2])
      const bowl = D - tank
      const oval = roundedRect(W * 0.96, bowl, W * 0.45, 7)
      const z = D / 2 - bowl / 2
      k.prism(
        "pan",
        "Toilet pan",
        body,
        ring(oval, W * 0.1),
        seatY - 5,
        [0, (seatY - 5) / 2, z - 2],
        [-90, 0, 0],
        true
      )
      k.prism(
        "rim",
        "Toilet rim",
        body,
        oval,
        5,
        [0, seatY - 2.5, z],
        [-90, 0, 0],
        true
      )
      k.prism(
        "seat",
        "Seat lid",
        k.derive("lid", "body", 0.3),
        ring(oval, 0.8),
        2.4,
        [0, seatY + 1.2, z],
        [-90, 0, 0],
        true
      )
      return
    }
    case "bathtub":
    case "tub-alcove": {
      const free = s.kind === "bathtub"
      const outer = free
        ? roundedRect(W, D, D * 0.46, 8)
        : roundedRect(W, D, 1.4, 2)
      const inner = free
        ? ring(outer, 5)
        : roundedRect(W - 16, D - 14, D * 0.24, 7)
      const n = outer.length
      const wall = free ? ring(outer, 7) : outer
      k.prism(
        "tub",
        "Bathtub",
        body,
        wall,
        H * 0.86,
        [0, H * 0.43, 0],
        [-90, 0, 0],
        free
      )
      if (free)
        k.prism(
          "tub-upper",
          "Bathtub rim",
          body,
          outer,
          H * 0.12,
          [0, H * 0.92, 0],
          [-90, 0, 0],
          true
        )
      else
        k.prism(
          "tub-upper",
          "Bathtub rim",
          body,
          outer,
          H * 0.12,
          [0, H * 0.92, 0],
          [-90, 0, 0]
        )
      k.prism(
        "water",
        "Bath water",
        k.define("water", "#a9d3dc", "glass"),
        inner,
        0.5,
        [0, H * 0.985 + 0.1, 0],
        [-90, 0, 0]
      )
      if (n)
        k.tube(
          "tap",
          "Bath tap",
          chrome,
          [
            [W / 2 - 9, H * 0.96, -D * 0.12],
            [W / 2 - 9, H + 15, -D * 0.12],
            [W / 2 - 22, H + 15, -D * 0.12],
            [W / 2 - 22, H + 11, -D * 0.12],
          ],
          1.3,
          4
        )
      return
    }
    case "shower":
    case "shower-round": {
      const glass = k.define("glass", "#cfe0e2", "glass")
      const p = 2.4
      const curve = s.kind === "shower-round"
      if (curve) {
        const pts: V2[] = [
          [-W / 2, D / 2],
          [-W / 2, -D / 2 + D * 0.5],
          ...range(9).map((i): V2 => {
            const a = Math.PI + (i / 8) * (Math.PI / 2)
            return [
              -W / 2 + W * 0.98 + Math.cos(a) * W * 0.98,
              D / 2 - D * 0.98 + D * 0.5 + Math.sin(a) * D * 0.48,
            ]
          }),
          [W / 2, -D / 2],
          [W / 2, D / 2],
        ]
        k.prism(
          "tray",
          "Shower tray",
          body,
          pts.map(([x, y]): V2 => [-x, y]),
          5,
          [0, 2.5, 0],
          [-90, 0, 0]
        )
      } else k.box("tray", "Shower tray", body, [W, 5, D], [0, 0, 0])
      for (const [x, z] of [
        [-W / 2 + p / 2, D / 2 - p / 2],
        [W / 2 - p / 2, D / 2 - p / 2],
        [W / 2 - p / 2, -D / 2 + p / 2],
      ])
        k.box("post", "Frame post", chrome, [p, H - 5, p], [x, 5, z])
      k.box(
        "pane",
        "Glass panel",
        glass,
        [W - p * 2, H - 9, 0.7],
        [0, 6, D / 2 - p / 2]
      )
      k.box(
        "pane",
        "Glass panel",
        glass,
        [0.7, H - 9, D - p * 2],
        [W / 2 - p / 2, 6, 0]
      )
      k.box("rail", "Top rail", chrome, [W, 2, p], [0, H - 3, D / 2 - p / 2])
      k.box("rail", "Top rail", chrome, [p, 2, D], [W / 2 - p / 2, H - 3, 0])
      k.tube(
        "riser",
        "Shower riser",
        chrome,
        [
          [-W * 0.1, 95, -D / 2 + 3],
          [-W * 0.1, H - 6, -D / 2 + 3],
          [-W * 0.1, H - 6, -D / 2 + 26],
        ],
        1.1,
        6
      )
      k.cyl("head", "Shower head", chrome, 10, 1.4, [
        -W * 0.1,
        H - 9,
        -D / 2 + 26,
      ])
      return
    }
  }
}

export const PLAY = ["kitchen", "easel", "tunnel", "display"] as const
export interface PlaySpec {
  family: "play"
  kind: (typeof PLAY)[number]
}

export function buildPlay(k: Kit, s: PlaySpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const second = k.slot("second", "body")
  const third = k.slot("third", "second")
  if (s.kind === "kitchen") {
    const top = H * 0.46
    k.box("carcass", "Play cabinet", body, [W, top - 2, D - 1.6], [0, 0, -0.8])
    k.box("top", "Counter", second, [W, 2, D], [0, top - 2, 0])
    for (const [x, id] of [
      [-W / 4, "door-1"],
      [W / 4, "door-2"],
    ] as const)
      k.group(
        id,
        {
          t: "hinge",
          axis: "y",
          pivot: [x < 0 ? -W / 2 : W / 2, 0, D / 2 - 1.4],
          angle: x < 0 ? -95 : 95,
        },
        () => {
          k.box(
            "door",
            "Play door",
            second,
            [W / 2 - 1, top - 6, 1.4],
            [x, 1.6, D / 2 - 0.7]
          )
          if (x > 0)
            k.box(
              "window",
              "Oven window",
              k.define("glass", "#cfe0e2", "glass"),
              [W * 0.3, top * 0.4, 0.3],
              [x, top * 0.3, D / 2 + 0.1]
            )
          k.rod(
            "handle",
            "Handle",
            k.define("handle", "#8c8f92", "metal"),
            [x - W * 0.12, top - 7, D / 2 + 1.6],
            [x + W * 0.12, top - 7, D / 2 + 1.6],
            0.6
          )
        }
      )
    for (const x of [-W / 2 + 1.4, W / 2 - 1.4])
      k.box("post", "Upright", body, [2, H - top, 3], [x, top, -D / 2 + 2])
    k.box(
      "shelf",
      "Shelf",
      body,
      [W, 2, D * 0.4],
      [0, H * 0.78, -D / 2 + D * 0.2]
    )
    k.box(
      "back",
      "Back panel",
      second,
      [W - 4, H * 0.16, 0.8],
      [0, H - H * 0.17, -D / 2 + 1]
    )
    k.lathe(
      "sink",
      "Play sink",
      k.define("steel", "#b9bcbf", "metal"),
      [
        [0, 0.1],
        [W * 0.13, 0.1],
        [W * 0.15, 0.6],
        [W * 0.16, 0.6],
      ],
      [-W / 4, top, 1]
    )
    for (const dx of [-0.07, 0.07])
      k.cyl(
        "ring",
        "Play burner",
        k.define("dark", "#2c2e30", "paint"),
        W * 0.06,
        0.4,
        [W / 4 + W * dx, top, 1]
      )
    k.tube(
      "faucet",
      "Play faucet",
      k.define("steel", "#b9bcbf", "metal"),
      [
        [-W / 4, top, -D * 0.22],
        [-W / 4, top + 13, -D * 0.22],
        [-W / 4, top + 13, 0],
      ],
      0.8,
      4
    )
    return
  }
  if (s.kind === "easel") {
    for (const x of [-W / 2 + 1.6, W / 2 - 1.6])
      for (const z of [-1, 1])
        k.beam(
          "leg",
          "Easel leg",
          body,
          [x, 0, (z * D) / 2 - z],
          [x, H, z],
          3,
          1.8
        )
    const lean = (Math.atan2(D / 2 - 2, H) * 180) / Math.PI
    for (const z of [-1, 1])
      k.put(
        "board",
        z > 0 ? "Whiteboard" : "Blackboard",
        z > 0
          ? k.define("board", "#f7f7f5", "gloss")
          : k.define("chalk", "#2f3a36", "paint"),
        { t: "box", s: [W - 5, H * 0.48, 1] },
        [0, H * 0.68, z * (D * 0.2)],
        [z * -lean, 0, 0]
      )
    k.box("tray", "Tray", body, [W - 4, 1.4, D * 0.66], [0, H * 0.36, 0])
    return
  }
  if (s.kind === "tunnel") {
    const r = Math.min(H, D) / 2
    const n = 9
    for (const i of range(n))
      k.put(
        "tunnel",
        "Tunnel ring",
        i % 2 ? second : body,
        { t: "cyl", r: r * (i % 2 ? 0.97 : 1), h: W / n, n: 28 },
        [-W / 2 + (W / n) * (i + 0.5), r, 0],
        [0, 0, 90]
      )
    k.put(
      "opening",
      "Tunnel opening",
      k.define("dark", "#3a3a3a", "fabric"),
      { t: "cyl", r: r * 0.9, h: 0.5, n: 28 },
      [W / 2 + 0.1, r, 0],
      [0, 0, 90]
    )
    return
  }
  for (const x of [-W / 2 + 0.9, W / 2 - 0.9])
    k.box("side", "Side", body, [1.8, H, D], [x, 0, 0])
  const n = clamp(Math.round(H / 32), 2, 5)
  for (const i of range(n)) {
    const y = (H / n) * i + 4
    k.box("shelf", "Shelf", body, [W - 3.6, 1.6, D * 0.86], [0, y, 0])
    k.box("lip", "Shelf lip", body, [W - 3.6, 5, 1.2], [0, y, D * 0.42])
    for (const [j, x] of spread(
      clamp(Math.round(W / 26), 1, 4),
      -W * 0.32,
      W * 0.32
    ).entries())
      k.put(
        "book",
        "Picture book",
        [second, third, body][(i + j) % 3],
        { t: "box", s: [19, (H / n) * 0.66, 1.2] },
        [x, y + 2 + (H / n) * 0.33, D * 0.18],
        [-13, 0, 0]
      )
  }
}

export const WALL_SHELVES = [
  "board",
  "bracket",
  "box",
  "ledge",
  "tiered",
  "rail",
] as const
export interface WallShelfSpec {
  family: "wall-shelf"
  kind: (typeof WALL_SHELVES)[number]
  boards?: number
  thickness?: number
}

export function buildWallShelf(k: Kit, s: WallShelfSpec, [W, D, H]: V3) {
  const body = k.slot("body")
  const metal = k.slot("bracket", k.define("bracket", "#4a4c4f", "metal"))
  const t = clamp(s.thickness ?? 2, 1, 6)
  const n = clamp(Math.round(s.boards ?? 1), 1, 5)
  if (s.kind === "ledge") {
    k.box(
      "back",
      "Ledge back",
      body,
      [W, Math.max(4, H), 1.4],
      [0, 0, -D / 2 + 0.7]
    )
    k.box("ledge", "Ledge", body, [W, 1.6, D], [0, 0, 0])
    k.box(
      "lip",
      "Front lip",
      body,
      [W, Math.min(3, H * 0.6), 1.2],
      [0, 0, D / 2 - 0.6]
    )
    return
  }
  if (s.kind === "box") {
    k.box("top", "Top", body, [W, t, D], [0, H - t, 0])
    k.box("bottom", "Bottom", body, [W, t, D], [0, 0, 0])
    for (const x of [-W / 2 + t / 2, W / 2 - t / 2])
      k.box("side", "Side", body, [t, H - t * 2, D], [x, t, 0])
    k.box(
      "back",
      "Back",
      k.derive("back", "body", -0.05),
      [W - t * 2, H - t * 2, 0.5],
      [0, t, -D / 2 + 0.3]
    )
    for (const y of spread(n + 1, t, H - t).slice(1, -1))
      k.box("shelf", "Shelf", body, [W - t * 2, t * 0.8, D - 1], [0, y, 0.3])
    k.surface = { y: H, w: W, d: D, z: 0 }
    return
  }
  const ys = n > 1 ? spread(n, H * 0.06, H - t) : [H - t]
  for (const y of ys) k.box("board", "Shelf board", body, [W, t, D], [0, y, 0])
  if (s.kind === "tiered" || s.kind === "rail")
    for (const x of [-W * 0.36, W * 0.36])
      k.box("rail", "Wall rail", metal, [2.2, H, 1.4], [x, 0, -D / 2 + 0.7])
  if (s.kind !== "board")
    for (const y of ys)
      for (const x of [-W * 0.36, W * 0.36]) {
        k.box(
          "bracket",
          "Bracket arm",
          metal,
          [2, 1, D * 0.86],
          [x, y - 1, -D * 0.06]
        )
        k.beam(
          "bracket-brace",
          "Bracket brace",
          metal,
          [x, y - 1, D * 0.24],
          [x, y - Math.min(12, D * 0.6), -D / 2 + 1],
          1.2,
          0.8
        )
      }
  k.surface = { y: H, w: W, d: D, z: 0 }
}
