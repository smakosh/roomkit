import { clamp, range, spread, type Kit } from "./kit"
import { randomFrom } from "./mesh"
import type { Leaf, LeafShape, V3 } from "./types"

export const POTS = [
  "taper",
  "round",
  "square",
  "basket",
  "bowl",
  "none",
] as const
export const PLANTS = [
  "rosette",
  "upright",
  "petiole",
  "mound",
  "tree",
  "cane",
  "stalks",
  "trailing",
  "hedge",
  "palm",
  "conifer",
  "cactus",
  "succulent",
  "orchid",
  "none",
] as const

export interface PlantSpec {
  family: "plant"
  pot: { type: (typeof POTS)[number]; width: number; height: number }
  plant: (typeof PLANTS)[number]
  leaf?: { shape: LeafShape; length: number; width: number; count?: number }
  stems?: number
  bloom?: { count: number; size: number }
  legs?: number
  tiers?: number
}

const GOLDEN = 2.39996
const TAU = Math.PI * 2

function stand(k: Kit, s: PlantSpec, [W, D, H]: V3) {
  const wood = k.slot("body", "pot")
  const n = clamp(s.tiers ?? 1, 1, 5)
  for (const y of spread(n, n > 1 ? H * 0.12 : H - 3, H - 3))
    if (W / D > 1.4)
      k.box("tier", "Plant shelf", wood, [W * 0.92, 1.8, D * 0.92], [0, y, 0])
    else
      k.cyl(
        "tier",
        "Plant shelf",
        wood,
        Math.min(W, D) * 0.46,
        1.8,
        [0, y, 0],
        {
          n: 32,
        }
      )
  for (const x of [-W * 0.4, W * 0.4])
    for (const z of [-D * 0.4, D * 0.4])
      k.rod(
        "leg",
        "Leg",
        k.slot("legs", "body", "pot"),
        [x, 0, z],
        [x, H - 1, z],
        0.9
      )
}

function pot(
  k: Kit,
  s: PlantSpec,
  [W, D, H]: V3
): { r: number; rim: number; long: number; deep: number } {
  const mat = k.slot("pot", "body")
  const soil = k.define("soil", "#4a3a2e", "leaf")
  const none = s.plant === "none"
  const lift = clamp(s.legs ?? 0, 0, H * 0.5)
  const pw = none ? Math.min(W, D) : clamp(s.pot.width, 3, Math.max(W, 6))
  const ph = none ? H - lift : clamp(s.pot.height, 2.5, H * 0.72)
  const r = pw / 2
  if (lift)
    for (const i of range(4)) {
      const a = (i / 4) * TAU + Math.PI / 4
      k.rod(
        "leg",
        "Leg",
        k.slot("legs", "pot"),
        [Math.sin(a) * r * 0.92, 0, Math.cos(a) * r * 0.92],
        [Math.sin(a) * r * 0.84, lift + ph * 0.3, Math.cos(a) * r * 0.84],
        0.9
      )
    }
  if (s.pot.type === "square") {
    const wide = none || s.plant === "hedge" ? W : pw
    const deep = none || s.plant === "hedge" ? D : pw
    const t = clamp(Math.min(wide, deep) * 0.06, 0.4, 2)
    k.box("pot", "Pot", mat, [wide, ph * 0.94, deep], [0, lift, 0], { r: 0.4 })
    for (const [w, d, x, z] of [
      [wide, t, 0, deep / 2 - t / 2],
      [wide, t, 0, t / 2 - deep / 2],
      [t, deep - t * 2, wide / 2 - t / 2, 0],
      [t, deep - t * 2, t / 2 - wide / 2, 0],
    ])
      k.box("rim", "Pot rim", mat, [w, ph * 0.06, d], [x, lift + ph * 0.94, z])
    k.box(
      "soil",
      "Soil",
      soil,
      [wide - t * 2, 0.3, deep - t * 2],
      [0, lift + ph * 0.94, 0]
    )
    return { r, rim: lift + ph * 0.95, long: wide, deep }
  }
  if (s.pot.type === "none") return { r: r || 4, rim: lift, long: pw, deep: pw }
  const bowl = s.pot.type === "bowl"
  const round = bowl || s.pot.type === "round"
  k.lathe(
    "pot",
    s.pot.type === "basket" ? "Basket" : "Pot",
    mat,
    bowl
      ? [
          [0, 0],
          [r * 0.52, 0],
          [r * 0.86, ph * 0.2],
          [r, ph * 0.52],
          [r * 0.94, ph * 0.84],
          [r * 0.86, ph],
          [r * 0.76, ph],
          [r * 0.76, ph * 0.9],
          [0, ph * 0.9],
        ]
      : round
        ? [
            [0, 0],
            [r * 0.84, 0],
            [r * 0.96, ph * 0.05],
            [r, ph * 0.16],
            [r, ph],
            [r * 0.9, ph],
            [r * 0.88, ph * 0.9],
            [0, ph * 0.9],
          ]
        : [
            [0, 0],
            [r * (s.pot.type === "basket" ? 0.84 : 0.74), 0],
            [r, ph],
            [r * 0.9, ph],
            [r * 0.88, ph * 0.9],
            [0, ph * 0.9],
          ],
    [0, lift, 0]
  )
  k.cyl(
    "soil",
    "Soil",
    soil,
    r * (bowl ? 0.74 : 0.86),
    0.4,
    [0, lift + ph * 0.89, 0],
    { n: 20 }
  )
  return { r: r * 0.85, rim: lift + ph * 0.9, long: pw, deep: pw }
}

export function buildPlant(k: Kit, s: PlantSpec, size: V3) {
  const [W, D, H] = size
  if (s.tiers && s.tiers > 0) {
    stand(k, s, size)
    if (s.plant === "none") return
  }
  const { r, rim, long, deep } = pot(k, s, size)
  if (s.plant === "none") return
  const fh = Math.max(3, H - rim)
  const rnd = randomFrom(Math.round(W * 7 + H * 3) + 11)
  const spin = () => rnd() * TAU
  const R = Math.min(W, D) / 2
  const shape = s.leaf?.shape ?? "oval"
  const ll = clamp(s.leaf?.length ?? fh * 0.3, 0.8, Math.hypot(R, fh) * 1.1)
  const lw = clamp(s.leaf?.width ?? ll * 0.4, 0.15, ll * 1.3)
  const count = (base: number, max: number) =>
    clamp(Math.round(s.leaf?.count ?? base), 3, max)
  const green = k.slot("leaf", k.define("leaf", "#4f8a4c", "leaf"))
  const tones = [
    green,
    k.derive("leaf-dark", green, -0.14),
    k.derive("leaf-pale", green, 0.1),
  ]
  const wood = k.define("stalk", "#7a6146", "wood")
  const stemMat = k.derive("stem", green, -0.12)
  const list: Leaf[] = []
  const leaf = (
    p: V3,
    yaw: number,
    pitch: number,
    droop: number,
    l = ll,
    w = lw,
    form: LeafShape = shape
  ) => list.push({ p, yaw, pitch, droop, l, w, s: form })
  const tuft = (
    at: V3,
    n: number,
    l: number,
    w: number,
    [high, low]: [number, number],
    droop: number,
    base = 0
  ) => {
    for (const i of range(n)) {
      const u = (i + 0.5) / n
      const yaw = i * GOLDEN + rnd() * 0.4
      const off = base * Math.sqrt(u)
      leaf(
        [at[0] + Math.sin(yaw) * off, at[1], at[2] + Math.cos(yaw) * off],
        yaw,
        high + (low - high) * u + (rnd() - 0.5) * 0.16,
        droop * (0.35 + u * 0.8),
        l * (0.78 + rnd() * 0.22),
        w
      )
    }
  }
  const dome = (
    [x, y, z]: V3,
    [a, b, c]: V3,
    n: number,
    from = -0.35,
    l = ll,
    w = lw
  ) => {
    for (const i of range(n)) {
      const u = from + (1 - from) * ((i + 0.5) / n)
      const yaw = i * GOLDEN + rnd() * 0.5
      const deepness = 0.55 + 0.45 * Math.sqrt(rnd())
      const ring = Math.sqrt(Math.max(0, 1 - u * u)) * deepness
      leaf(
        [
          x + Math.sin(yaw) * ring * a,
          y + u * deepness * b,
          z + Math.cos(yaw) * ring * c,
        ],
        yaw + (rnd() - 0.5) * 0.9,
        u * 0.9 + (rnd() - 0.5) * 0.7,
        0.5 + rnd() * 0.5,
        l * (0.75 + rnd() * 0.4),
        w * (0.85 + rnd() * 0.25)
      )
    }
  }
  const curve = (a: V3, b: V3, c: V3, rad: number, mat = stemMat) =>
    k.tube("stem", "Stem", mat, [a, b, c], rad, Math.hypot(W, fh) * 0.4)

  switch (s.plant) {
    case "rosette":
      tuft([0, 0, 0], count(18, 46), ll, lw, [1.35, 0.3], 1.1, r * 0.3)
      break
    case "succulent":
      tuft([0, 0, 0], count(26, 40), ll, lw, [1.35, 0.12], -0.3, r * 0.2)
      break
    case "upright":
      tuft([0, 0, 0], count(12, 90), ll, lw, [1.54, 1.12], 0.3, r * 0.72)
      break
    case "petiole": {
      const n = count(9, 18)
      for (const i of range(n)) {
        const u = (i + 0.5) / n
        const yaw = i * GOLDEN + rnd() * 0.3
        const out = (R - ll * 0.45) * (0.3 + 0.7 * Math.sqrt(u))
        const up = Math.max(ll * 0.3, fh - ll * 0.2) * (1 - 0.62 * u ** 1.3)
        const [sx, cz] = [Math.sin(yaw), Math.cos(yaw)]
        const tip: V3 = [sx * out, up, cz * out]
        curve(
          [sx * r * 0.2, rim, cz * r * 0.2],
          [sx * out * 0.35, rim + up * 0.72, cz * out * 0.35],
          [tip[0], rim + tip[1], tip[2]],
          clamp(H * 0.004, 0.18, 0.8)
        )
        leaf(tip, yaw, 0.35 - u * 0.5, 0.8)
      }
      break
    }
    case "mound":
      dome([0, fh * 0.34, 0], [R * 0.86, fh * 0.6, R * 0.86], count(60, 130))
      break
    case "tree": {
      const n = clamp(s.stems ?? 1, 1, 4)
      const high = fh * 0.46
      for (const i of range(n)) {
        const a = (i / n) * TAU
        const off = n > 1 ? r * 0.28 : 0
        k.tube(
          "trunk",
          "Trunk",
          wood,
          [
            [Math.sin(a) * off, rim - 1, Math.cos(a) * off],
            [
              Math.sin(a + 1) * off + W * 0.02,
              rim + high * 0.5,
              Math.cos(a + 1) * off,
            ],
            [Math.sin(a + 2) * off, rim + high, Math.cos(a + 2) * off],
          ],
          clamp((H * 0.012) / Math.sqrt(n), 0.4, 2.6),
          10
        )
      }
      for (const i of range(6)) {
        const a = i * GOLDEN
        k.rod(
          "branch",
          "Branch",
          wood,
          [0, rim + high * (0.62 + (i % 3) * 0.14), 0],
          [
            Math.sin(a) * R * 0.6,
            rim + fh * (0.6 + (i % 3) * 0.12),
            Math.cos(a) * R * 0.6,
          ],
          clamp(H * 0.004, 0.25, 0.9)
        )
      }
      const cl = clamp(ll, R * 0.16, R * 0.62)
      dome(
        [0, fh * 0.68, 0],
        [R * 0.84, fh * 0.32, R * 0.84],
        count(110, 170),
        -0.92,
        cl,
        lw * (cl / ll)
      )
      break
    }
    case "cane": {
      const n = clamp(s.stems ?? 1, 1, 4)
      const reach = Math.min(ll, R * (n > 1 ? 0.8 : 1.05))
      for (const i of range(n)) {
        const a = i * GOLDEN + 0.4
        const off = n > 1 ? R * 0.26 : 0
        const top = (fh - reach * 0.62) * (1 - i * (0.56 / n))
        const at: V3 = [Math.sin(a) * off, top, Math.cos(a) * off]
        k.rod(
          "trunk",
          "Trunk",
          wood,
          [at[0] * 0.5, rim - 1, at[2] * 0.5],
          [at[0], rim + top, at[2]],
          clamp(H * 0.011, 0.5, 3)
        )
        tuft(
          at,
          Math.round(count(22, 34) / (n > 2 ? 1.4 : 1)),
          reach,
          lw,
          [1.4, -0.35],
          1.1
        )
      }
      break
    }
    case "stalks": {
      const n = clamp(s.stems ?? 5, 2, 9)
      const each = Math.round(count(18, 26))
      const tight = lw / ll < 0.24
      for (const i of range(n)) {
        const a = i * GOLDEN + 0.3
        const high = fh * (1 - (i % 4) * 0.09)
        const lean = R * (tight ? 0.34 : 0.62) * (0.4 + 0.6 * ((i + 1) / n))
        const [sx, cz] = [Math.sin(a), Math.cos(a)]
        const at = (t: number): V3 => [
          sx * (r * 0.4 + (lean - r * 0.4) * t * t),
          high * t,
          cz * (r * 0.4 + (lean - r * 0.4) * t * t),
        ]
        const [p0, p1, p2] = [at(0), at(0.55), at(0.97)]
        k.tube(
          "cane",
          "Cane",
          tight ? k.define("cane", "#a7a15f", "leaf") : stemMat,
          [
            [p0[0], rim - 0.6, p0[2]],
            [p1[0], rim + p1[1], p1[2]],
            [p2[0], rim + p2[1], p2[2]],
          ],
          clamp(H * 0.0045, 0.25, 1),
          fh * 0.3
        )
        for (const j of range(each)) {
          const t =
            (tight ? 0.2 : 0.16) + ((tight ? 0.8 : 0.84) * (j + 0.5)) / each
          const yaw = tight ? spin() : a + (j % 2 ? 1.35 : -1.35)
          const p = at(t)
          for (const q of tight ? [-0.55, 0.1, 0.7] : [0]) {
            const twig = tight ? R * 0.16 * (1.25 - t * 0.6) * rnd() : 0
            leaf(
              [p[0] + Math.sin(yaw) * twig, p[1], p[2] + Math.cos(yaw) * twig],
              yaw + q,
              tight ? 0.35 - rnd() * 0.6 : 0.65,
              tight ? 0.5 : 0.35,
              ll * (0.75 + rnd() * 0.4)
            )
          }
        }
      }
      break
    }
    case "trailing": {
      const above = Math.max(4, fh)
      dome([0, above * 0.24, 0], [r * 1.5, above * 0.7, r * 1.5], count(34, 60))
      const vines = clamp(s.stems ?? 12, 5, 18)
      for (const i of range(vines)) {
        const a = i * GOLDEN
        const down = rim * (0.55 + 0.45 * rnd())
        const n = Math.max(3, Math.round(down / Math.max(1.6, ll * 0.72)))
        for (const j of range(n)) {
          const t = (j + 0.6) / n
          const out = r * 1.16 + (R - r * 1.16 - ll * 0.3) * Math.sqrt(t) * 0.8
          leaf(
            [Math.sin(a) * out, -down * t + rim * 0.06, Math.cos(a) * out],
            a + (j % 2 ? 0.8 : -0.8),
            -0.55,
            0.5,
            ll * (0.8 + rnd() * 0.3)
          )
        }
      }
      break
    }
    case "hedge": {
      const blades = shape === "strap" || shape === "needle"
      const cell = Math.max(
        blades ? 0.9 : ll * 0.5,
        Math.sqrt((long * deep) / 130)
      )
      const [nx, nz] = [
        Math.max(3, Math.round(long / cell)),
        Math.max(2, Math.round(deep / cell)),
      ]
      for (const i of range(nx))
        for (const j of range(nz)) {
          const x = ((i + 0.2 + rnd() * 0.6) / nx - 0.5) * (long - 1)
          const z = ((j + 0.2 + rnd() * 0.6) / nz - 0.5) * (deep - 1)
          if (blades)
            leaf(
              [x, 0, z],
              spin(),
              1.42 + rnd() * 0.12,
              0.2,
              fh * (0.86 + rnd() * 0.14)
            )
          else
            for (const h of [0.15, 0.45, 0.78])
              leaf([x, fh * h, z], spin(), 0.3 + rnd() * 0.6, 0.6)
        }
      break
    }
    case "palm": {
      const n = clamp(s.stems ?? 11, 5, 16)
      for (const i of range(n)) {
        const u = (i + 0.5) / n
        const yaw = i * GOLDEN + rnd() * 0.3
        const start = 1.42 - u * 0.62
        const l = Math.hypot(R, fh) * (0.96 - u * 0.12)
        const bend = 0.95 + u * 0.35
        let [out, up] = [r * 0.2, 0]
        const steps = 15
        const line: V3[] = []
        for (const j of range(steps + 1)) {
          const t = j / steps
          const p = start - bend * t * t
          line.push([Math.sin(yaw) * out, up, Math.cos(yaw) * out])
          if (t > 0.3)
            for (const side of [-1, 1])
              leaf(
                line[j],
                yaw + side * (1.05 - t * 0.5),
                p * 0.55,
                0.55,
                clamp(ll, l * 0.16, l * 0.42) *
                  Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.7,
                clamp(lw, 0.5, 4),
                "lance"
              )
          out += (Math.cos(p) * l) / steps
          up += (Math.sin(p) * l) / steps
        }
        const mid = line[7]
        const end = line[steps]
        curve(
          [line[0][0], rim, line[0][2]],
          [mid[0], rim + mid[1], mid[2]],
          [end[0], rim + end[1], end[2]],
          clamp(H * 0.003, 0.2, 0.7)
        )
      }
      break
    }
    case "conifer": {
      k.rod(
        "trunk",
        "Trunk",
        wood,
        [0, rim - 1, 0],
        [0, H - 2, 0],
        clamp(H * 0.012, 0.4, 3)
      )
      const tiers = clamp(Math.round(fh / 7), 6, 13)
      for (const i of range(tiers)) {
        const t = i / tiers
        const rad = R * (1 - t * 0.9)
        const n = Math.round(15 - t * 6)
        for (const j of range(n)) {
          const yaw = (j / n) * TAU + i * 0.7
          const y = fh * (0.05 + t * 0.88)
          leaf([0, y, 0], yaw, 0.16 + t * 0.35, 0.5, rad, rad * 0.34, "lance")
          leaf(
            [Math.sin(yaw) * rad * 0.42, y, Math.cos(yaw) * rad * 0.42],
            yaw + (j % 2 ? 0.7 : -0.7),
            0.05,
            0.5,
            rad * 0.5,
            rad * 0.2,
            "lance"
          )
        }
      }
      leaf([0, fh * 0.9, 0], 0, 1.5, 0, fh * 0.12, fh * 0.04, "lance")
      break
    }
    case "cactus": {
      const n = clamp(s.stems ?? 1, 1, 5)
      const cr = clamp(n > 1 ? r * 0.4 : R * 0.7, 1, 12)
      for (const i of range(n)) {
        const a = i * GOLDEN
        const off = n > 1 && i ? cr * 1.5 : 0
        const h = fh * (i ? 0.62 - i * 0.08 : 1)
        k.put(
          "cactus",
          "Cactus",
          green,
          { t: "pad", s: [cr * 2, h + 1, cr * 2], r: cr * 0.96 },
          [Math.sin(a) * off, rim + h / 2 - 0.5, Math.cos(a) * off]
        )
      }
      break
    }
    case "orchid": {
      tuft([0, 0, 0], 6, Math.min(ll, R * 1.1), lw, [0.7, 0.15], 0.9, r * 0.1)
      const bloom = k.slot("flower", k.define("flower", "#e9a7c4", "leaf"))
      const flowers: Leaf[] = []
      const size = clamp(s.bloom?.size ?? W * 0.2, 2, R)
      for (const i of range(clamp(s.stems ?? 2, 1, 3))) {
        const a = i * 2.6 + 0.6
        const [sx, cz] = [Math.sin(a), Math.cos(a)]
        const tip = R * 0.86
        curve(
          [sx * r * 0.2, rim, cz * r * 0.2],
          [sx * r * 0.4, rim + fh * 0.98, cz * r * 0.4],
          [sx * tip, rim + fh * 0.72, cz * tip],
          0.28
        )
        for (const j of range(6)) {
          const t = j / 5
          const at: V3 = [
            sx * (r * 0.4 + (tip - r * 0.4) * t),
            fh * (0.62 + 0.3 * Math.sin(Math.PI * (0.32 + t * 0.6))),
            cz * (r * 0.4 + (tip - r * 0.4) * t),
          ]
          for (const q of range(5))
            flowers.push({
              p: at,
              yaw: a + (q / 5) * TAU,
              pitch: 0.35,
              droop: 0.2,
              l: size / 2,
              w: size * 0.42,
              s: "round",
            })
        }
      }
      k.put("bloom", "Flowers", bloom, { t: "foliage", list: flowers }, [
        0,
        rim,
        0,
      ])
      break
    }
  }

  const reach = (l: Leaf) =>
    Math.hypot(l.p[0], l.p[2]) +
    Math.max(0, Math.cos(l.pitch - l.droop * 0.5)) * l.l
  const high = (l: Leaf) =>
    l.p[1] + Math.max(0, Math.sin(l.pitch - l.droop * 0.4)) * l.l
  const wide = Math.max(...list.map(reach), 0.1)
  const tall = Math.max(...list.map(high), 0.1)
  const fx = clamp((s.plant === "hedge" ? wide : R) / wide, 0.45, 1.5)
  const fy = clamp(fh / tall, 0.45, 1.5)
  const fit = s.plant === "conifer" ? 1 : Math.sqrt(fx * fy)
  for (const l of list) {
    l.p = [l.p[0] * fx, l.p[1] > 0 ? l.p[1] * fy : l.p[1], l.p[2] * fx]
    l.l *= fit
    l.w *= fit
  }
  if (s.bloom && s.plant !== "orchid") {
    const bloom = k.slot("flower", k.define("flower", "#e58fa8", "leaf"))
    const flowers: Leaf[] = []
    const n = clamp(Math.round(s.bloom.count), 1, 60)
    const size = clamp(s.bloom.size, 0.6, W * 0.7)
    const spike = s.plant === "upright" || s.plant === "stalks"
    for (const i of range(n)) {
      const u = Math.sqrt((i + 0.4) / n)
      const a = i * GOLDEN
      const at: V3 = [
        Math.sin(a) * R * 0.78 * u,
        fh * (0.98 - 0.36 * u * u) - (spike ? rnd() * fh * 0.3 : 0),
        Math.cos(a) * R * 0.78 * u,
      ]
      k.rod(
        "flower-stem",
        "Flower stem",
        stemMat,
        [at[0] * 0.3, rim + fh * 0.2, at[2] * 0.3],
        [at[0], rim + at[1] - size * 0.1, at[2]],
        clamp(size * 0.03, 0.08, 0.3)
      )
      const petals = size > 3 ? 8 : 5
      for (const ring of size > 3 ? [0, 1] : [0])
        for (const q of range(petals))
          flowers.push({
            p: at,
            yaw: a + ((q + ring * 0.5) / petals) * TAU,
            pitch: 0.25 + ring * 0.55,
            droop: 0.25,
            l: (size / 2) * (ring ? 0.72 : 1),
            w: size * (size > 7 ? 0.24 : 0.3),
            s: "oval",
          })
    }
    k.put("bloom", "Flowers", bloom, { t: "foliage", list: flowers }, [
      0,
      rim,
      0,
    ])
  }
  tones.forEach((mat, i) => {
    const mine = list.filter((_, j) => j % 3 === i)
    if (mine.length)
      k.put("leaves", "Leaves", mat, { t: "foliage", list: mine }, [0, rim, 0])
  })
}
