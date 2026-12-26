import {
  buildCase,
  handleOn,
  leg,
  wheel,
  type BuildOptions,
  type Cell,
  type Handle,
  type LegShape,
} from "./case"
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

export const TOPS = [
  "rect",
  "rounded",
  "round",
  "oval",
  "pebble",
  "half",
] as const
export type TopShape = (typeof TOPS)[number]

export const TABLE_LEGS = [
  "corner",
  "splay",
  "trestle",
  "a-frame",
  "pedestal",
  "cross",
  "x",
  "sled",
  "panel",
  "hairpin",
  "tripod",
  "t-frame",
  "box",
  "spool",
  "drum",
  "ring",
  "c-frame",
] as const
export type TableLegs = (typeof TABLE_LEGS)[number]

export const STRETCHERS = ["none", "sides", "h", "box", "x"] as const

export interface TableSpec {
  family: "table"
  top: {
    shape: TopShape
    thickness: number
    radius?: number
    slats?: number
    lip?: number
    seams?: number
  }
  legs: {
    type: TableLegs
    shape?: LegShape
    width?: number
    inset?: number
  }
  apron?: number
  drawers?: number
  handle?: Handle
  shelves?: number
  rim?: number
  stretcher?: (typeof STRETCHERS)[number]
  units?: { side: "left" | "right" | "both"; width: number; cells: Cell[] }
  hutch?: {
    height: number
    depth: number
    groups: { size: number; cells: Cell[] }[]
  }
  nest?: number
  casters?: boolean
  mirror?: boolean
}

export function slab(
  k: Kit,
  id: string,
  label: string,
  mat: string,
  shape: TopShape,
  [w, h, d]: V3,
  [x, y, z]: V3,
  radius = 3
) {
  if (shape === "rect" && radius < 1.2)
    return void k.box(id, label, mat, [w, h, d], [x, y, z])
  if (shape === "round") {
    if (Math.abs(w - d) < 2)
      return void k.cyl(id, label, mat, w / 2, h, [x, y, z], {
        n: 40,
      })
    shape = "oval"
  }
  const pts: V2[] =
    shape === "oval"
      ? ellipse(w, d, 36)
      : shape === "pebble"
        ? pebble(w, d)
        : shape === "half"
          ? [
              ...ellipse(w, d * 2, 40)
                .filter((p) => p[1] <= 0.01)
                .map((p): V2 => [p[0], p[1] + d / 2]),
            ]
          : roundedRect(
              w,
              d,
              shape === "rounded" ? Math.max(radius, 4) : radius
            )
  k.prism(id, label, mat, pts, h, [x, y + h / 2, z], [-90, 0, 0], true)
}

export function buildTable(k: Kit, s: TableSpec, size: V3, o: BuildOptions) {
  const nest = clamp(Math.round(s.nest ?? 1), 1, 3)
  if (nest > 1) {
    const [W, D, H] = size
    range(nest).forEach((i) => {
      const f = 1 - i * 0.2
      const [w, d, h] = [W * f, D * f * 0.86, H * (1 - i * 0.13)]
      k.within(
        [i * W * 0.1, 0, -D / 2 + (D * 0.86) / 2 + i * D * 0.16],
        i ? `nest-${i + 1}-` : "",
        () => single(k, s, [w, d, h], o)
      )
    })
    k.surface = { y: H, w: W, d: D * 0.86, z: -D * 0.07 }
    return
  }
  single(k, s, size, o)
}

function single(k: Kit, s: TableSpec, [W, D, H0]: V3, o: BuildOptions) {
  const hutch = s.hutch && s.hutch.height > 4 ? s.hutch : null
  const mirror = s.mirror ? Math.min(70, H0 * 0.42) : 0
  const H = H0 - (hutch?.height ?? 0) - mirror
  const th = clamp(s.top.thickness, 0.8, Math.min(14, H * 0.4))
  const lip = clamp(s.top.lip ?? 0, 0, 12)
  const topY = H - th - lip
  const topMat = k.slot("top", "body", "legs")
  const legMat = k.slot("legs", "top")
  const shape = s.top.shape
  const curved = shape === "round" || shape === "oval" || shape === "pebble"
  const w = clamp(s.legs.width ?? 4.5, 1, 40)
  const inset = clamp(s.legs.inset ?? 2, 0, Math.min(W, D) * 0.35)
  const type = s.legs.type
  const form = s.legs.shape ?? "square"
  const low = s.casters ? 5 : 0
  const apron = clamp(s.apron ?? 0, 0, H * 0.4)
  const drawers = clamp(Math.round(s.drawers ?? 0), 0, 5)
  const units = s.units && s.units.width > 10 ? s.units : null

  const slats = Math.round(s.top.slats ?? 0)
  if (slats > 2 && !curved) {
    const along = W >= D
    const span = along ? D : W
    const each = span / slats
    for (const i of range(slats))
      k.box(
        "slat",
        "Top slat",
        topMat,
        along ? [W, th, each - 0.7] : [each - 0.7, th, D],
        along
          ? [0, topY, -D / 2 + each * (i + 0.5)]
          : [-W / 2 + each * (i + 0.5), topY, 0]
      )
    for (const x of [-W * 0.32, W * 0.32])
      k.box("batten", "Batten", topMat, [4, 1.8, D * 0.9], [x, topY - 1.8, 0])
  } else {
    const seams = curved ? 0 : clamp(Math.round(s.top.seams ?? 0), 0, 3)
    if (seams) {
      const each = W / (seams + 1)
      for (const i of range(seams + 1))
        slab(
          k,
          i === 0 || i === seams ? "leaf" : "top",
          seams > 1 && (i === 0 || i === seams) ? "Table leaf" : "Table top",
          topMat,
          "rect",
          [each - 0.25, th, D],
          [-W / 2 + each * (i + 0.5), topY, 0],
          0
        )
    } else
      slab(
        k,
        "top",
        "Table top",
        topMat,
        shape,
        [W, th, D],
        [0, topY, 0],
        s.top.radius ?? 0
      )
  }
  if (lip > 0) {
    if (curved && Math.abs(W - D) < 4)
      k.lathe(
        "lip",
        "Tray edge",
        topMat,
        [
          [W / 2, 0],
          [W / 2, lip],
          [W / 2 - 0.8, lip],
          [W / 2 - 0.8, 0],
        ],
        [0, topY + th, 0]
      )
    else {
      for (const z of [-D / 2 + 0.4, D / 2 - 0.4])
        k.box("lip", "Tray edge", topMat, [W, lip, 0.8], [0, topY + th, z])
      for (const x of [-W / 2 + 0.4, W / 2 - 0.4])
        k.box(
          "lip",
          "Tray edge",
          topMat,
          [0.8, lip, D - 1.6],
          [x, topY + th, 0]
        )
    }
  }

  const reach = curved ? 0.68 : 1
  const lx = (W / 2) * reach - (curved ? 0 : inset + w / 2)
  const lz = (D / 2) * reach - (curved ? 0 : inset + w / 2)
  const rear = shape === "half" ? -D / 2 + inset + w / 2 : -lz
  const spots: [number, number][] = [
    [-lx, rear],
    [lx, rear],
    [-lx, lz],
    [lx, lz],
  ]
  const open = (x: number, z: number) =>
    !units ||
    !(
      ((units.side !== "right" && x < 0) || (units.side !== "left" && x > 0)) &&
      Math.abs(z) >= 0
    )
  const standing = topY
  switch (type) {
    case "corner":
    case "splay":
      for (const [x, z] of spots)
        if (open(x, z))
          k.within([0, low, 0], "", () =>
            leg(
              k,
              legMat,
              type === "splay" ? "splayed" : form,
              type === "splay" ? x * 0.82 : x,
              type === "splay" ? z * 0.82 : z,
              standing - low,
              w,
              "leg",
              "Leg"
            )
          )
      break
    case "tripod":
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2 + Math.PI
        const r = Math.min(W, D) / 2
        k.rod(
          "leg",
          "Leg",
          legMat,
          [Math.sin(a) * r * 0.94, w / 2, Math.cos(a) * r * 0.94],
          [Math.sin(a) * r * 0.34, standing, Math.cos(a) * r * 0.34],
          w / 2
        )
      }
      break
    case "ring": {
      const r = Math.min(W, D) / 2 - inset - w / 2
      const around = range(28).map((i): V3 => {
        const a = (i / 28) * Math.PI * 2
        return [Math.sin(a) * r, w / 2, Math.cos(a) * r]
      })
      k.tube("foot-ring", "Foot ring", legMat, around, w / 2, 0, true)
      for (const i of range(3)) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 6
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r]
        k.rod("leg", "Leg", legMat, [x, w / 2, z], [x, standing, z], w / 2)
      }
      break
    }
    case "c-frame": {
      const [xl, xr] = [-W / 2 + inset + w / 2, W / 2 - inset - w / 2]
      const z = D / 2 - inset - w / 2
      for (const sz of [-z, z])
        k.tube(
          "side-frame",
          "Side frame",
          legMat,
          [
            [xr, w / 2, sz],
            [xl, w / 2, sz],
            [xl, standing - w / 2, sz],
            [xr * 0.7, standing - w / 2, sz],
          ],
          w / 2,
          4
        )
      k.rod(
        "crossbar",
        "Crossbar",
        legMat,
        [xl, w / 2, -z],
        [xl, w / 2, z],
        w / 2
      )
      break
    }
    case "hairpin":
      for (const [x, z] of spots) {
        const [ix, iz] = [Math.sign(x) * 7, Math.sign(z) * 7]
        k.tube(
          "leg",
          "Hairpin leg",
          legMat,
          [
            [x - ix, standing, z],
            [x, 0.6, z],
            [x, standing, z - iz],
          ],
          Math.min(0.8, w / 2),
          1
        )
      }
      break
    case "pedestal": {
      const r = Math.min(W, D) * 0.31
      const neck = clamp(w / 2, 2, 7)
      k.lathe(
        "pedestal",
        "Pedestal",
        legMat,
        [
          [0, 0],
          [r, 0],
          [r, 1],
          [r * 0.82, 2.2],
          [r * 0.42, 5],
          [neck * 1.25, standing * 0.24],
          [neck, standing * 0.5],
          [neck * 1.1, standing * 0.8],
          [neck * 2, standing - 1.5],
          [neck * 3, standing],
          [0, standing],
        ],
        [0, 0, 0]
      )
      break
    }
    case "cross": {
      const r = Math.min(W, D) * 0.36
      k.cyl(
        "column",
        "Column",
        legMat,
        clamp(w / 2, 2, 6),
        standing - 3,
        [0, 3, 0]
      )
      for (const a of [45, 135])
        k.box("foot", "Foot", legMat, [r * 2, 3, clamp(w, 3.5, 8)], [0, 0, 0], {
          rot: [0, a, 0],
        })
      for (const a of [45, 135])
        k.box(
          "arm",
          "Top support",
          legMat,
          [r * 1.5, 2, clamp(w * 0.8, 3, 6)],
          [0, standing - 2, 0],
          { rot: [0, a, 0] }
        )
      break
    }
    case "trestle": {
      const x = W / 2 - Math.max(inset, W * 0.12)
      for (const sx of [-x, x]) {
        k.box("foot", "Trestle foot", legMat, [w, w, D * 0.82], [sx, 0, 0])
        k.box(
          "upright",
          "Trestle upright",
          legMat,
          [w * 0.8, standing - w * 2, clamp(w * 2.6, 8, 22)],
          [sx, w, 0]
        )
        k.box(
          "head",
          "Trestle head",
          legMat,
          [w, w, D * 0.74],
          [sx, standing - w, 0]
        )
      }
      k.box(
        "stretcher",
        "Stretcher",
        legMat,
        [x * 2 - w, w * 1.4, w * 0.6],
        [0, standing * 0.34, 0]
      )
      break
    }
    case "a-frame": {
      const x = W / 2 - Math.max(8, W * 0.14)
      for (const sx of [-x, x]) {
        for (const sz of [-1, 1])
          for (const dx of [-10, 10])
            k.beam(
              "trestle-leg",
              "Trestle leg",
              legMat,
              [sx + dx, 0, sz * D * 0.42],
              [sx + dx * 0.7, standing - 2, sz * D * 0.1],
              w * 0.6,
              w * 0.8
            )
        k.box(
          "trestle-top",
          "Trestle rail",
          legMat,
          [27, 3, D * 0.3],
          [sx, standing - 3, 0]
        )
        for (const sz of [-1, 1])
          k.box(
            "trestle-bar",
            "Trestle crossbar",
            legMat,
            [20, 2.4, 2],
            [sx, standing * 0.34, sz * D * 0.32]
          )
      }
      break
    }
    case "x":
      for (const sx of [-W / 2 + inset + w / 2, W / 2 - inset - w / 2])
        for (const dir of [-1, 1])
          k.beam(
            "leg",
            "Cross leg",
            legMat,
            [sx + dir * w * 0.26, 0, (dir * D * 0.84) / 2],
            [sx + dir * w * 0.26, standing, (-dir * D * 0.84) / 2],
            w * 0.5,
            w
          )
      k.box(
        "stretcher",
        "Stretcher",
        legMat,
        [W - inset * 2 - w * 2, w * 0.7, w * 0.7],
        [0, standing * 0.48, 0]
      )
      break
    case "sled":
      for (const sx of [-W / 2 + inset + w / 2, W / 2 - inset - w / 2]) {
        const z = D / 2 - inset - w / 2
        if (form === "round" || form === "tapered")
          k.tube(
            "sled",
            "Leg frame",
            legMat,
            [
              [sx, standing, -z],
              [sx, w / 2, -z],
              [sx, w / 2, z],
              [sx, standing, z],
            ],
            w / 2,
            5
          )
        else {
          for (const sz of [-z, z])
            k.box("sled-leg", "Leg", legMat, [w, standing, w], [sx, 0, sz])
          k.box("sled-foot", "Leg rail", legMat, [w, w, z * 2 - w], [sx, 0, 0])
          k.box(
            "sled-head",
            "Top rail",
            legMat,
            [w, w, z * 2 - w],
            [sx, standing - w, 0]
          )
        }
      }
      if (W > 90)
        k.box(
          "crossbar",
          "Crossbar",
          legMat,
          [W - inset * 2 - w * 2, w * 0.8, w * 0.8],
          [0, standing - w, -D / 2 + inset + w]
        )
      break
    case "panel":
      for (const [side, sx] of [
        ["left", -W / 2 + inset + w / 2],
        ["right", W / 2 - inset - w / 2],
      ] as const)
        if (open(sx, 0))
          k.box(
            `side-${side}`,
            `${side} side panel`,
            legMat,
            [w, standing, D - inset * 2],
            [sx, 0, 0]
          )
      if (W > 70)
        k.box(
          "back-rail",
          "Back rail",
          legMat,
          [W - inset * 2 - w * 2, Math.min(30, standing * 0.42), 1.8],
          [0, standing * 0.52, -D / 2 + 6]
        )
      break
    case "t-frame": {
      const x = W / 2 - Math.max(14, W * 0.16)
      for (const sx of [-x, x]) {
        k.box("foot", "Foot", legMat, [7, 3, D * 0.86], [sx, 0, 0])
        k.box(
          "column",
          "Lifting column",
          legMat,
          [8, standing * 0.62, 5.5],
          [sx, 3, 0]
        )
        k.box(
          "column-inner",
          "Inner column",
          k.derive("inner", "legs", 0.12),
          [6.4, standing * 0.34, 4.2],
          [sx, 3 + standing * 0.62, 0]
        )
        k.box(
          "arm",
          "Top bracket",
          legMat,
          [6, 2.4, D * 0.66],
          [sx, standing - 2.4, 0]
        )
      }
      k.box(
        "crossbar",
        "Crossbar",
        legMat,
        [x * 2 - 8, 4.5, 3],
        [0, standing - 7, 0]
      )
      break
    }
    case "box":
      k.box(
        "base",
        "Base",
        legMat,
        [W - inset * 2, standing, D - inset * 2],
        [0, 0, 0]
      )
      break
    case "drum":
      k.cyl(
        "drum",
        "Drum base",
        legMat,
        Math.min(W, D) / 2 - inset,
        standing,
        [0, 0, 0],
        { n: 36 }
      )
      break
    case "spool": {
      const r = Math.min(W, D) / 2
      k.cyl("foot", "Base disc", legMat, r * 0.94, th, [0, 0, 0], { n: 36 })
      k.cyl(
        "column",
        "Column",
        legMat,
        clamp(w / 2, 3, r * 0.6),
        standing - th,
        [0, th, 0]
      )
      break
    }
  }

  const innerX = lx - w / 2
  if (apron > 1 && (type === "corner" || type === "splay" || type === "sled")) {
    const y = standing - apron
    const pull = type === "splay" ? 0.72 : 1
    const [ax, az] = curved ? [lx * 0.92, lz * 0.92] : [lx * pull, lz * pull]
    const mat = k.slot("apron", "legs", "top")
    if (!(drawers && !units))
      k.box("apron", "Front apron", mat, [ax * 2 - w, apron, 1.9], [0, y, az])
    k.box(
      "apron",
      "Back apron",
      mat,
      [ax * 2 - w, apron, 1.9],
      [0, y, rear === -lz ? -az : rear]
    )
    for (const x of [-ax, ax])
      if (open(x, 0))
        k.box(
          "apron-side",
          "Side apron",
          mat,
          [1.9, apron, az * 2 - w],
          [x, y, 0]
        )
  }
  if (drawers && !units) {
    const dh = apron > 5 ? apron : Math.min(12, standing * 0.24)
    const y = standing - dh
    const mat = k.slot("front", "drawer", "top")
    const wide =
      type === "corner" || type === "splay"
        ? innerX * 2
        : W - inset * 2 - w * 2 - 1
    const each = wide / drawers
    const depth = D - inset * 2 - 4
    if (apron <= 5)
      k.box(
        "case",
        "Drawer case",
        k.slot("body", "legs", "top"),
        [wide + 1.4, dh + 0.8, depth],
        [0, y - 0.4, -0.6]
      )
    for (const i of range(drawers)) {
      const x = -wide / 2 + each * (i + 0.5)
      k.group(`drawer-${i + 1}`, { t: "slide", by: [0, 0, D * 0.42] }, () => {
        const z = apron > 5 ? lz + 0.95 : depth / 2 + 0.2
        k.box(
          "drawer-front",
          "Drawer front",
          mat,
          [each - 0.5, dh - 0.4, 1.8],
          [x, y + 0.2, z - 0.9]
        )
        handleOn(
          k,
          s.handle ?? "knob",
          [x - each / 2, x + each / 2, y, y + dh],
          z,
          "drawer"
        )
        if (o.interior)
          k.box(
            "drawer-base",
            "Drawer box",
            k.define("inside", "#efece6", "paint"),
            [each - 2.4, dh * 0.55, D * 0.7],
            [x, y + 0.6, z - 1.8 - D * 0.35]
          )
      })
    }
  }
  const shelves = clamp(Math.round(s.shelves ?? 0), 0, 4)
  if (shelves) {
    const mat = k.slot("shelf", "top")
    const sy = spread(
      shelves,
      standing * (shelves > 1 ? 0.12 : 0.24),
      standing * (shelves > 1 ? 0.62 : 0.24)
    )
    for (const y of sy) {
      const f = type === "splay" ? 0.8 : 0.96
      slab(
        k,
        "shelf",
        "Shelf",
        mat,
        curved ? shape : "rect",
        curved
          ? [W * 0.74, Math.min(th, 2.2), D * 0.74]
          : [(lx * 2 + w * 0.6) * f, Math.min(th, 2.4), (lz * 2 + w * 0.6) * f],
        [0, y, 0],
        0
      )
      if (s.rim && curved && Math.abs(W - D) < 4)
        k.wrap(
          "shelf-rim",
          "Tray edge",
          mat,
          range(37).map((i): V2 => {
            const a = (i / 36) * Math.PI * 2
            return [Math.sin(a) * W * 0.37, Math.cos(a) * W * 0.37]
          }),
          () => y,
          () => y + (s.rim ?? 0),
          0.9
        )
    }
  }
  const stretch = s.stretcher ?? "none"
  if (stretch !== "none" && (type === "corner" || type === "splay")) {
    const y = standing * 0.24
    const b = clamp(w * 0.55, 1.4, 4)
    if (stretch !== "x")
      for (const x of [-lx, lx])
        k.box(
          "stretcher",
          "Side stretcher",
          legMat,
          [b, b * 1.4, lz * 2 - w],
          [x, y, 0]
        )
    if (stretch === "h")
      k.box(
        "stretcher",
        "Middle stretcher",
        legMat,
        [lx * 2 - b, b * 1.4, b],
        [0, y, 0]
      )
    if (stretch === "box")
      for (const z of [-lz, lz])
        k.box(
          "stretcher",
          "Long stretcher",
          legMat,
          [lx * 2 - w, b * 1.4, b],
          [0, y, z]
        )
    if (stretch === "x")
      for (const dir of [-1, 1])
        k.beam(
          "stretcher",
          "Cross stretcher",
          legMat,
          [-lx, y, -lz * dir],
          [lx, y + 0.01, lz * dir],
          b,
          b
        )
  }
  if (s.casters) for (const [x, z] of spots) wheel(k, x, z, low + 0.5)

  if (units) {
    const uw = clamp(units.width, 18, W * 0.48)
    const sides =
      units.side === "both" ? [-1, 1] : units.side === "left" ? [-1] : [1]
    sides.forEach((side, i) =>
      k.within([side * (W / 2 - uw / 2), 0, 0], `unit${i ? "-2" : ""}-`, () =>
        buildCase(
          k,
          {
            family: "case",
            panel: 1.8,
            base: { type: "floor", height: 0 },
            split: "cols",
            groups: [{ size: 1, cells: units.cells }],
          },
          [uw, D, standing],
          o
        )
      )
    )
  }
  if (hutch) {
    const hd = clamp(hutch.depth, 10, D)
    k.within([0, H, -D / 2 + hd / 2], "hutch-", () =>
      buildCase(
        k,
        {
          family: "case",
          panel: 1.8,
          back: true,
          base: { type: "floor", height: 0 },
          split: "cols",
          groups: hutch.groups,
        },
        [W, hd, hutch.height],
        o
      )
    )
  }
  if (mirror) {
    const mw = Math.min(W * 0.56, 60)
    k.box(
      "mirror-frame",
      "Mirror frame",
      k.slot("frame", "top"),
      [mw, mirror, 2],
      [0, H, -D / 2 + 2]
    )
    k.box(
      "mirror",
      "Mirror",
      k.define("mirror", "#c9d6da", "mirror"),
      [mw - 5, mirror - 5, 0.4],
      [0, H + 2.5, -D / 2 + 3.2]
    )
  }
  k.surface = {
    y: H - lip,
    w: W,
    d: hutch ? D - hutch.depth : D,
    z: hutch ? hutch.depth / 2 : 0,
  }
}
