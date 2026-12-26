import { clamp, range, spread, type Kit } from "./kit"
import type { V2, V3 } from "./types"

export const MOUNTS = [
  "floor",
  "table",
  "pendant",
  "ceiling",
  "wall",
  "clamp",
] as const
export const SHADES = [
  "drum",
  "cone",
  "dome",
  "bell",
  "globe",
  "cylinder",
  "bowl",
  "disc",
  "spot",
  "bar",
  "paper",
  "square",
  "flower",
  "cage",
  "bulb",
] as const
export type Shade = (typeof SHADES)[number]
export const LAMP_BASES = [
  "disc",
  "square",
  "tripod",
  "block",
  "vase",
  "ball",
  "frame",
  "cross",
  "none",
] as const
export const STEMS = ["straight", "arc", "arm", "none"] as const
export const ARRANGE = ["single", "row", "ring", "stagger"] as const

export interface LampSpec {
  family: "lamp"
  mount: (typeof MOUNTS)[number]
  base: { type: (typeof LAMP_BASES)[number]; width?: number; height?: number }
  stem: { type: (typeof STEMS)[number]; width?: number }
  shade: { type: Shade; width: number; height: number; outline?: V2[] }
  count?: number
  arrange?: (typeof ARRANGE)[number]
}

function shadeAt(
  k: Kit,
  s: LampSpec,
  [x, y, z]: V3,
  w: number,
  h: number,
  aim: "up" | "down" | "side",
  yaw = 0
) {
  const mat = k.slot("shade", "body")
  const r = w / 2
  const at: V3 = [x, y, z]
  const type = s.shade.type
  const tilt: V3 | undefined = aim === "side" ? [-58, yaw, 0] : undefined
  const bulb = (dy: number, size = Math.min(3, r * 0.4)) =>
    k.put(
      "bulb",
      "Bulb",
      k.define("bulb", "#ffedc2", "bulb"),
      {
        t: "lathe",
        pts: range(7).map((i): V2 => {
          const a = (i / 6) * Math.PI
          return [Math.sin(a) * size, -Math.cos(a) * size]
        }),
      },
      [x, y + dy, z]
    )
  const skin = (pts: V2[], n?: number) =>
    k.lathe("shade", "Lamp shade", mat, pts, at, tilt, n)
  const traced = s.shade.outline
  if (traced && aim !== "side") {
    skin(
      traced.map(([a, b]): V2 => [a * r, b * h]),
      36
    )
    if (traced[0][0] > 0.2) bulb(h * 0.42)
    return
  }
  switch (type) {
    case "drum":
    case "cylinder":
      skin([
        [r, 0],
        [type === "drum" ? r * 0.94 : r, h],
      ])
      break
    case "cone":
      skin([
        [r, 0],
        [Math.max(1.6, r * 0.42), h],
      ])
      break
    case "square":
      k.put(
        "shade",
        "Lamp shade",
        mat,
        { t: "cyl", r: r * 1.32, r2: r * 1.32, h, n: 4 },
        [x, y + h / 2, z]
      )
      break
    case "dome":
      skin([
        [r, 0],
        [r * 0.98, h * 0.26],
        [r * 0.86, h * 0.54],
        [r * 0.6, h * 0.8],
        [r * 0.24, h * 0.96],
        [Math.min(2, r * 0.2), h],
      ])
      break
    case "bell":
      skin([
        [r, 0],
        [r * 0.84, h * 0.16],
        [r * 0.6, h * 0.42],
        [r * 0.44, h * 0.7],
        [r * 0.24, h * 0.92],
        [Math.min(2, r * 0.2), h],
      ])
      break
    case "bowl":
      skin([
        [r * 0.1, 0],
        [r * 0.58, h * 0.16],
        [r * 0.88, h * 0.5],
        [r, h],
      ])
      break
    case "globe":
    case "paper": {
      const n = 12
      skin(
        range(n + 1).map((i): V2 => {
          const a = (i / n) * Math.PI
          const rib = type === "paper" && i % 2 ? 0.975 : 1
          return [
            Math.max(i === 0 || i === n ? r * 0.18 : 0, Math.sin(a) * r * rib),
            h / 2 - (Math.cos(a) * h) / 2,
          ]
        })
      )
      break
    }
    case "disc":
      skin([
        [0, 0],
        [r * 0.96, 0],
        [r, h * 0.3],
        [r, h * 0.8],
        [r * 0.9, h],
        [0, h],
      ])
      break
    case "spot": {
      const spot = k.slot("shade", "body")
      k.put(
        "spot",
        "Spotlight",
        spot,
        { t: "cyl", r: r, r2: r * 0.72, h },
        [x, y + h / 2, z],
        aim === "side" ? [-62, yaw, 0] : [aim === "up" ? 180 : -24, yaw, 0]
      )
      return
    }
    case "bar":
      k.box("light-bar", "Light bar", mat, [w, h, Math.max(3, h)], at)
      return
    case "flower": {
      const petals = 14
      for (const ring of [0, 1])
        for (const i of range(petals)) {
          const a = (i / petals) * Math.PI * 2 + ring * 0.22
          const f = ring ? 0.7 : 1
          k.beam(
            "petal",
            "Shade petal",
            mat,
            [
              x + Math.sin(a) * r * 0.22,
              y + h * (ring ? 0.94 : 0.72),
              z + Math.cos(a) * r * 0.22,
            ],
            [
              x + Math.sin(a) * r * f,
              y + h * (ring ? 0.44 : 0.16),
              z + Math.cos(a) * r * f,
            ],
            r * 0.34,
            0.5
          )
        }
      bulb(h * 0.5)
      return
    }
    case "cage": {
      for (const i of range(8)) {
        const a = (i / 8) * Math.PI * 2
        k.tube(
          "wire",
          "Shade wire",
          mat,
          [
            [x + Math.sin(a) * r * 0.5, y, z + Math.cos(a) * r * 0.5],
            [x + Math.sin(a) * r, y + h * 0.4, z + Math.cos(a) * r],
            [x, y + h, z],
          ],
          0.35,
          6
        )
      }
      bulb(h * 0.52)
      return
    }
    case "bulb":
      bulb(h / 2, Math.min(r, h / 2))
      return
  }
  if (aim !== "side" && type !== "disc") bulb(h * 0.42)
}

export function buildLamp(k: Kit, s: LampSpec, [W, D, H]: V3) {
  const metal = k.slot("base", "stem", "body")
  const stem = k.slot("stem", "base", "body")
  const n = clamp(Math.round(s.count ?? 1), 1, 9)
  const sw = clamp(s.shade.width, 4, Math.max(W, D, 8))
  const shH = clamp(s.shade.height, 2, H)
  const bw = clamp(s.base.width ?? Math.min(W, D) * 0.6, 4, Math.max(W, D))
  const slim = s.stem.type === "arc" || s.stem.type === "arm"
  const r = clamp(
    (s.stem.width ?? 2) / 2,
    0.35,
    slim ? (s.mount === "floor" ? 1.5 : 0.9) : 7
  )
  const spread3 = (
    y: number,
    power: number,
    kind: "all" | "down" | "up" = "all"
  ) => k.light.push({ at: [0, y, 0], spread: kind, power })

  if (s.mount === "pendant" || s.mount === "ceiling") {
    const row = s.arrange === "row" || s.shade.type === "bar"
    const flush = s.mount === "ceiling" || s.base.type !== "none" || n > 1
    if (n === 1) {
      if (s.mount === "ceiling" && s.shade.type !== "bar") {
        k.cyl(
          "canopy",
          "Ceiling cup",
          metal,
          Math.min(6, W * 0.2),
          Math.max(1.4, H - shH),
          [0, H - Math.max(1.4, H - shH), 0]
        )
        shadeAt(
          k,
          s,
          [0, H - Math.max(1.4, H - shH) - shH, 0],
          Math.min(sw, W),
          shH,
          "down"
        )
      } else
        shadeAt(
          k,
          s,
          [0, 0, 0],
          s.shade.type === "bar" ? W : Math.min(sw, W),
          Math.min(shH, H),
          "down"
        )
      if (s.mount === "pendant")
        k.cyl("socket", "Lamp holder", metal, 1.9, 5, [
          0,
          Math.min(shH, H) - 2,
          0,
        ])
    } else {
      const top = H - 2.4
      if (flush && row)
        k.box(
          "rail",
          "Ceiling rail",
          metal,
          [W, 2.4, Math.min(8, D)],
          [0, top, 0]
        )
      else if (flush)
        k.cyl("canopy", "Ceiling cup", metal, clamp(bw / 2, 5, W * 0.4), 2.4, [
          0,
          top,
          0,
        ])
      const rad = Math.max(0, W / 2 - sw / 2)
      for (const i of range(n)) {
        const a = (i / n) * Math.PI * 2
        const x = row
          ? n === 1
            ? 0
            : -W / 2 + sw / 2 + ((W - sw) * i) / (n - 1)
          : Math.sin(a) * rad
        const z = row ? 0 : Math.cos(a) * rad * (D / W)
        const drop = s.arrange === "stagger" ? (i % 3) * (H * 0.16) : 0
        const y = s.shade.type === "spot" ? top - shH - 2 : drop
        shadeAt(
          k,
          s,
          [x, y, z],
          sw,
          Math.min(shH, H - 3),
          "down",
          row ? (i % 2 ? 40 : -40) : (a * 180) / Math.PI
        )
        const y0 = y + Math.min(shH, H - 3) - 0.6
        if (top - y0 > 1)
          k.rod(
            "arm",
            row || s.arrange === "stagger" ? "Cord" : "Lamp arm",
            stem,
            [x, y0, z],
            row || s.arrange === "stagger"
              ? [x, top, z]
              : [x * 0.1, top, z * 0.1],
            row ? 0.35 : Math.min(r, 0.9)
          )
      }
    }
    spread3(H * 0.3, 1.3, s.shade.type === "spot" ? "down" : "all")
    return
  }

  if (s.mount === "wall") {
    const plate = clamp(bw, 5, Math.min(W, 14))
    const py = H * 0.5
    k.put(
      "plate",
      "Wall plate",
      metal,
      { t: "cyl", r: plate / 2, h: 2, n: 24 },
      [0, py, -D / 2 + 1],
      [90, 0, 0]
    )
    const reach = D / 2 - Math.min(sw / 2, D / 2)
    for (const [i, x] of (n === 1
      ? [0]
      : spread(n, -W / 2 + sw / 2, W / 2 - sw / 2)
    ).entries()) {
      const y = s.shade.type === "spot" ? H - shH : clamp(H - shH, 0, H)
      if (s.shade.type === "bar")
        shadeAt(k, s, [0, H * 0.4, D / 2 - 3], W, shH, "down")
      else
        shadeAt(
          k,
          s,
          [x, y, reach],
          sw,
          shH,
          s.shade.type === "spot" ? "side" : "down",
          i % 2 ? 14 : -14
        )
      if (s.shade.type !== "bar" || !i)
        k.tube(
          "arm",
          "Wall arm",
          stem,
          [
            [x * 0.3, py, -D / 2 + 1.6],
            [x, py, reach * 0.4],
            [x, Math.max(y + 1, py + 1), reach],
          ],
          Math.min(r, 0.9),
          4
        )
    }
    spread3(H * 0.6, 0.8)
    return
  }

  const table = s.mount !== "floor"
  const baseH = clamp(
    s.base.height ??
      (s.base.type === "vase" || s.base.type === "ball" ? H - shH - 4 : 2.4),
    0.8,
    H
  )
  const headY = H - shH
  switch (s.base.type) {
    case "disc":
      k.cyl("base", "Base", metal, bw / 2, Math.min(baseH, 4), [0, 0, 0], {
        n: 32,
      })
      break
    case "square":
      k.box(
        "base",
        "Base",
        metal,
        [bw, Math.min(baseH, 5), Math.min(bw, D)],
        [0, 0, 0],
        { r: 0.6 }
      )
      break
    case "block":
      k.box(
        "base",
        "Base",
        metal,
        [bw, Math.min(baseH, headY), Math.min(bw, D)],
        [0, 0, 0],
        { r: 0.6 }
      )
      break
    case "ball":
    case "vase": {
      const bh = Math.min(baseH, headY)
      const br = bw / 2
      k.lathe(
        "base",
        "Base",
        metal,
        s.base.type === "ball"
          ? range(11).map((i): V2 => {
              const a = (i / 10) * Math.PI
              return [
                Math.max(i === 0 ? br * 0.45 : 0, Math.sin(a) * br),
                bh / 2 - (Math.cos(a) * bh) / 2,
              ]
            })
          : [
              [0, 0],
              [br * 0.62, 0],
              [br * 0.9, bh * 0.2],
              [br, bh * 0.42],
              [br * 0.82, bh * 0.68],
              [br * 0.42, bh * 0.88],
              [br * 0.3, bh],
              [0, bh],
            ],
        [0, 0, 0]
      )
      break
    }
    case "tripod": {
      const top = table ? headY * 0.86 : headY * 0.94
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2 + Math.PI
        k.rod(
          "leg",
          "Tripod leg",
          metal,
          [Math.sin(a) * (bw / 2), 0, Math.cos(a) * (bw / 2)],
          [Math.sin(a) * 2.4, top, Math.cos(a) * 2.4],
          Math.max(r, 0.8)
        )
      }
      k.cyl("hub", "Tripod hub", metal, 3.4, 3, [0, top - 1.5, 0])
      break
    }
    case "cross":
      for (const a of [45, 135])
        k.box(
          "foot",
          "Cross foot",
          metal,
          [bw, 1.4, clamp(r * 2.4, 1.6, 4)],
          [0, 0, 0],
          { rot: [0, a, 0] }
        )
      break
    case "frame":
      for (const x of [-bw / 2 + 0.8, bw / 2 - 0.8])
        for (const z of [-Math.min(bw, D) / 2 + 0.8, Math.min(bw, D) / 2 - 0.8])
          k.box(
            "frame",
            "Frame leg",
            metal,
            [1.6, table ? headY : H, 1.6],
            [x, 0, z]
          )
      break
  }
  const from = s.base.type === "tripod" ? headY * 0.92 : Math.min(baseH, headY)
  if (s.stem.type === "straight" && headY + shH * 0.6 > from)
    k.rod(
      "stem",
      "Stem",
      stem,
      [0, from, 0],
      [
        0,
        n > 1 && s.arrange === "stagger"
          ? H - 2
          : headY +
            shH *
              (s.shade.type === "globe" || s.shade.type === "paper"
                ? 0.1
                : 0.55),
        0,
      ],
      r
    )
  if (s.stem.type === "arc") {
    const x = -W / 2 + bw / 2
    const end: V3 = [W / 2 - sw / 2, headY - 1, 0]
    for (const p of k.parts.filter((q) => q.id.startsWith("base")))
      p.at = [p.at[0] + x, p.at[1], p.at[2]]
    k.tube(
      "stem",
      "Arc stem",
      stem,
      [
        [x, from, 0],
        ...range(11).map((i): V3 => {
          const a = Math.PI * (1 - (i / 10) * 0.76)
          const [rx, ry] = [(end[0] - x) * 0.575, H * 0.62 - 1]
          return [x + rx + Math.cos(a) * rx, H * 0.38 + Math.sin(a) * ry, 0]
        }),
        [end[0], headY + shH - 1, 0],
      ],
      r,
      6
    )
    shadeAt(k, s, [end[0], Math.max(0, headY - 1.5), 0], sw, shH, "down")
    k.light.push({ at: [end[0], headY, 0], spread: "down", power: 1.1 })
    return
  }
  if (s.stem.type === "arm") {
    const x = W * 0.1
    const elbow: V3 = [-W * 0.32, headY * 0.86, 0]
    const head: V3 = [W / 2 - sw / 2, H - shH * 0.7, 0]
    k.rod("arm-lower", "Lower arm", stem, [x, from, 0], elbow, r)
    k.rod("arm-upper", "Upper arm", stem, elbow, [head[0], H - 2, 0], r)
    k.put(
      "joint",
      "Arm joint",
      metal,
      { t: "cyl", r: r * 2, h: r * 3 },
      elbow,
      [90, 0, 0]
    )
    k.put(
      "shade",
      "Lamp shade",
      k.slot("shade", "body"),
      s.shade.type === "cylinder" || s.shade.type === "spot"
        ? { t: "cyl", r: sw / 2, r2: sw * 0.42, h: shH }
        : {
            t: "lathe",
            pts: [
              [sw / 2, 0],
              [sw * 0.42, shH * 0.36],
              [sw * 0.2, shH * 0.8],
              [sw * 0.12, shH],
            ],
          },
      [
        head[0],
        head[1] -
          (s.shade.type === "cylinder" || s.shade.type === "spot"
            ? 0
            : shH * 0.4),
        0,
      ],
      [0, 0, 18]
    )
    k.light.push({
      at: [head[0], head[1] - shH * 0.3, 0],
      spread: "down",
      power: 0.7,
    })
    return
  }
  if (n === 1) shadeAt(k, s, [0, headY, 0], sw, shH, "up")
  else
    for (const i of range(n)) {
      const a =
        s.arrange === "ring" ? (i / n) * Math.PI * 2 : i % 2 ? 1.2 : -1.2
      const y =
        s.arrange === "ring"
          ? headY
          : H - shH - i * ((H * (table ? 0.6 : 0.5)) / n)
      const reach = Math.max(sw * 0.62, W / 2 - sw / 2)
      const [x, z] = [Math.sin(a) * reach, Math.cos(a) * Math.min(reach, D / 2)]
      k.rod(
        "arm",
        "Lamp arm",
        stem,
        [0, y - 2, 0],
        [x, y + shH * 0.3, z],
        Math.min(r, 0.9)
      )
      shadeAt(
        k,
        s,
        [x, y, z],
        sw,
        shH,
        s.shade.type === "spot" ? "side" : "up",
        (a * 180) / Math.PI
      )
    }
  spread3(H - shH * 0.5, table ? 0.7 : 1.1)
}
