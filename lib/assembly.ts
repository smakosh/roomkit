import type { Point3 } from "@/lib/anatomy/iso-kit"
import {
  add,
  apply,
  IDENTITY,
  multiply,
  rotation,
  scale,
  sub,
  type Axis,
  type Mat3,
} from "@/lib/anatomy/solid3d"
import type { Category, Product } from "@/lib/types"

export type Finish =
  "body" | "front" | "fabric" | "metal" | "wood" | "glass" | "shade" | "bulb"

export type Tool = "hands" | "hex key" | "screwdriver" | "hammer"

export type Shape =
  | { kind: "box"; w: number; d: number; h: number }
  | {
      kind: "prism"
      radius: number
      length: number
      axis: Axis
      sides: number
      taper?: number
    }

export interface Move {
  step: number
  delay: number
  duration: number
  offset?: Point3
  tilt?: { axis: Axis; angle: number }
  swing?: { axis: Axis; pivot: Point3; angle: number }
}

export interface Part {
  id: string
  name: string
  finish: Finish
  shape: Shape
  center: Point3
  rot?: { axis: Axis; angle: number }
  hardware: boolean
  moves: Move[]
  hide?: { step: number; at: number }
}

export interface Count {
  name: string
  count: number
}

export interface Step {
  title: string
  detail: string
  tool: Tool
  duration: number
  parts: Count[]
  hardware: Count[]
}

export type Recipe =
  | "case"
  | "table"
  | "chair"
  | "swivel"
  | "sofa"
  | "bed"
  | "lamp"
  | "mirror"
  | "coatstand"
  | "cart"
  | "shell"
  | "poang"
  | "pouf"
  | "armlamp"

export interface Assembly {
  productId: string
  recipe: Recipe
  size: Point3
  parts: Part[]
  steps: Step[]
  people: 1 | 2
  minutes: number
}

interface Motion {
  from?: Point3
  tilt?: { axis: Axis; angle: number }
  swing?: { axis: Axis; pivot: Point3; angle: number }
  rot?: { axis: Axis; angle: number }
  gap?: number
  duration?: number
  hardware?: boolean
}

type Span = [number, number]

const HOLD = 0.9
const TILT_COS = Math.cos((9 * Math.PI) / 180)
const TILT_SIN = Math.sin((9 * Math.PI) / 180)

class Builder {
  parts: Part[] = []
  drafts: { title: string; detail: string; tool: Tool }[] = []
  private cursor = 0
  private serial = 0

  get current() {
    return this.drafts.length - 1
  }

  step(title: string, detail: string, tool: Tool = "hands") {
    this.drafts.push({ title, detail, tool })
    this.cursor = 0.15
  }

  pause(seconds: number) {
    this.cursor += seconds
  }

  private place(
    name: string,
    finish: Finish,
    shape: Shape,
    center: Point3,
    motion: Motion
  ) {
    const hardware = motion.hardware ?? false
    const duration = motion.duration ?? (hardware ? 0.55 : 1.15)
    const part: Part = {
      id: `p${this.serial++}`,
      name,
      finish,
      shape,
      center,
      rot: motion.rot,
      hardware,
      moves: [
        {
          step: this.current,
          delay: this.cursor,
          duration,
          offset: motion.from,
          tilt: motion.tilt,
          swing: motion.swing,
        },
      ],
    }
    this.cursor += motion.gap ?? (hardware ? 0.09 : 0.42)
    this.parts.push(part)
    return part
  }

  box(
    name: string,
    finish: Finish,
    [x0, x1]: Span,
    [y0, y1]: Span,
    [z0, z1]: Span,
    motion: Motion = {}
  ) {
    return this.place(
      name,
      finish,
      { kind: "box", w: x1 - x0, d: y1 - y0, h: z1 - z0 },
      [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      motion
    )
  }

  block(
    name: string,
    finish: Finish,
    center: Point3,
    [w, d, h]: Point3,
    motion: Motion = {}
  ) {
    return this.place(name, finish, { kind: "box", w, d, h }, center, motion)
  }

  rod(
    name: string,
    finish: Finish,
    axis: Axis,
    center: Point3,
    diameter: number,
    length: number,
    motion: Motion = {},
    sides = 14,
    taper?: number
  ) {
    return this.place(
      name,
      finish,
      { kind: "prism", radius: diameter / 2, length, axis, sides, taper },
      center,
      motion
    )
  }

  carry(parts: Part[], motion: Motion, gap = 0.3) {
    for (const part of parts) {
      part.moves.push({
        step: this.current,
        delay: this.cursor,
        duration: motion.duration ?? 1.1,
        offset: motion.from,
        tilt: motion.tilt,
        swing: motion.swing,
      })
    }
    this.cursor += gap
  }

  cover(hardware: Part[]) {
    for (const part of hardware)
      part.hide = { step: this.current, at: this.cursor + 0.95 }
  }

  build(product: Product, recipe: Recipe, size: Point3): Assembly {
    const steps = this.drafts.map((draft, index): Step => {
      const parts = this.parts.filter((p) => p.moves[0]!.step === index)
      const end = Math.max(
        1,
        ...this.parts.flatMap((p) =>
          p.moves
            .filter((m) => m.step === index)
            .map((m) => m.delay + m.duration)
        )
      )
      return {
        ...draft,
        duration: end + HOLD,
        parts: tally(parts.filter((p) => !p.hardware)),
        hardware: tally(parts.filter((p) => p.hardware)),
      }
    })
    const [w, d, h] = size
    const panels = this.parts.filter((p) => !p.hardware).length
    const fittings = this.parts.length - panels
    return {
      productId: product.id,
      recipe,
      size,
      parts: this.parts,
      steps,
      people: Math.max(w, d, h) >= 150 ? 2 : 1,
      minutes: Math.max(
        5,
        Math.round((panels * 1.6 + fittings * 0.45 + steps.length * 2) / 5) * 5
      ),
    }
  }
}

function tally(parts: Part[]): Count[] {
  const counts = new Map<string, number>()
  for (const p of parts) counts.set(p.name, (counts.get(p.name) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count }))
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v))

const spread = (count: number, from: number, to: number) =>
  Array.from({ length: count }, (_, i) =>
    count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1)
  )

const WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
}

function numberIn(text: string, pattern: RegExp) {
  const match = text.match(pattern)
  if (!match) return null
  const raw = match[1]!.toLowerCase()
  return WORDS[raw] ?? Number(raw)
}

const titleOf = (p: Product) => `${p.name} ${p.type ?? ""}`.toLowerCase()
const blurbOf = (p: Product) =>
  `${titleOf(p)} ${p.description ?? ""}`.toLowerCase()
const countIn = (text: string, noun: string) =>
  numberIn(
    text,
    new RegExp(`(\\d+|one|two|three|four|five|six|seven|eight)[- ]${noun}`)
  )
const METAL = /steel|metal|aluminum|aluminium|iron|chrome/
const WOOD =
  /pine|oak|ash|walnut|birch|beech|bamboo|acacia|veneer|eucalyptus|solid wood/
const metallic = (p: Product) =>
  p.materials.length
    ? p.materials.some((m) => METAL.test(m))
    : METAL.test(p.description ?? "")
const wooden = (p: Product) =>
  p.materials.length
    ? p.materials.some((m) => WOOD.test(m))
    : WOOD.test((p.description ?? "").toLowerCase())

const SHELL_CHAIRS =
  /tobias|odger|teodores|janinge|adde|melltorp|leifarne|karlpetter|svenbertil|fanbyn|baltsar|gunde|norraryd|nordmyra|kättil|kattil|kyrre|marius|frösvi|frosvi|dalfred|glenn|franklin|råvaror|ravaror|\bstig\b|snille|nisse|lidås|lidas|sigtrygg|vilmar|roberget|grönsta|gronsta|läckö|lacko|fejan|tärnö|tarno|genesön|geneson|husarö|husaro|väsman|vasman|laestad|\bagen\b|yngvar|rönninge.*bar|skälboda|skalboda|tossberg|nilsove|segerön|segeron/
const WOOD_CHAIRS =
  /ingolf|stefan|lisabo|ekedalen|nordviken|skogsta|rönninge|ronninge|norrmansö|norrmanso|nämmarö|nammaro|voxlöv|voxlov|pinntorp|kaustby|idolf|kullaberg|terje|danderyd|möckelby|mockelby|askholmen|bondholmen|klöven|kloven|sundvik|flisat|agam|mammut|borgeby|norden/
const GREY = /^#(9|a|b|c)[0-9a-f]{5}$|silver|chrome/i

const SOFT =
  /fabric|upholster|cushion|padded|leather|polyester|velvet|boucle|wool|cotton|linen|foam/

export function shellFinish(p: Product): Finish {
  if (p.materials.some((m) => /plastic|rattan|paper|wood/.test(m)))
    return "body"
  return p.materials.some((m) => SOFT.test(m)) || SOFT.test(blurbOf(p))
    ? "fabric"
    : "body"
}

export function chairStyle(p: Product): "chair" | "shell" {
  const text = blurbOf(p)
  if (/folding/.test(text)) return "chair"
  if (WOOD_CHAIRS.test(text)) return "chair"
  if (SHELL_CHAIRS.test(text)) return "shell"
  if (p.materials.length) {
    if (wooden(p) && !/plastic/.test(p.materials.join())) return "chair"
    if (p.materials.some((m) => /plastic|steel|metal|chrome/.test(m)))
      return "shell"
    return "chair"
  }
  if (
    /plastic|polypropylene|polycarbonate|chrome|steel|metal|moulded|molded|shell/.test(
      text
    )
  )
    return "shell"
  if (/solid wood|pine|oak|birch|beech|ash|rattan|bamboo/.test(text))
    return "chair"
  if ((p.colors ?? []).slice(1).some((c) => GREY.test(c))) return "shell"
  if (/^chairModern|^chairRounded/.test(p.model ?? "")) return "shell"
  return "chair"
}

interface CaseOptions {
  grid: [number, number] | null
  shelves: number
  doors: number
  drawers: number
  flaps: number
  base: "plinth" | "legs" | "none"
  back: boolean
  rail: boolean
  anchor: "wall" | "rail" | null
  cushion: boolean
  worktop: boolean
  sliding: boolean
  glass: boolean
  boxes: [number, number] | null
  basin: boolean
}

function caseOptions(p: Product, [W, , H]: Point3): CaseOptions {
  const text = `${p.name} ${p.type ?? ""} ${p.model ?? ""}`.toLowerCase()
  const blurb = blurbOf(p)
  const changing = /changing/.test(text)
  const boxes: [number, number] | null = /with box|storage box/.test(text)
    ? [clamp(Math.round(W / 35), 1, 4), clamp(Math.round(H / 24), 2, 5)]
    : null
  const sliding = /sliding/.test(text)
  const glass = /glass|mirror cab/.test(text)
  const wallHung =
    p.category === "upper-cabinet" ||
    (p.category === "bath-storage" && /wall|mirror cab/.test(text))
  const kallax =
    /kallax/.test(text) || (/eket/.test(text) && !/door|drawer/.test(text))
  const grid: [number, number] | null =
    kallax || (p.category === "shelving" && /cube|compartment/.test(text))
      ? [Math.max(1, Math.round(W / 38)), Math.max(1, Math.round(H / 38))]
      : null
  let drawers =
    numberIn(text, /(\d+)[- ]drawers?/) ??
    numberIn(text, /with (\d+) drawers/) ??
    0
  if (!drawers && /drawers/.test(text) && !/storage combination/.test(text))
    drawers = clamp(Math.round(H / 24), 2, 6)
  if (!drawers && /with drawer|drawer unit/.test(text)) drawers = 1
  if (!drawers && /pull-out/.test(text)) drawers = 1
  if (!drawers && !/\bdoors?\b/.test(text)) {
    const told = countIn(blurb, "drawers?")
    if (told && told <= 8) drawers = told
  }
  if (
    !drawers &&
    !changing &&
    (p.category === "dresser" || /chest of/.test(text))
  )
    drawers = clamp(Math.round(H / 24), 2, 6)
  if (changing || boxes || grid) drawers = 0
  if (!drawers && p.category === "nightstand" && /drawer/.test(text))
    drawers = H > 55 ? 2 : 1
  const flaps =
    p.category === "shoe-storage" && /cabinet/.test(text)
      ? (numberIn(text, /(\d+) compartments?/) ?? 2)
      : 0
  let doors = numberIn(text, /(\d+) doors?/) ?? 0
  const namesDoors = /\bdoors?\b|mirror cab/.test(text)
  const wantsDoors =
    !/\bopen\b/.test(text) &&
    (namesDoors ||
      /closed|wardrobe/.test(text) ||
      ["wardrobe", "upper-cabinet", "counter", "vanity", "sideboard"].includes(
        p.category
      ))
  if (!doors && wantsDoors && !flaps)
    doors =
      drawers && p.category !== "sideboard" && !namesDoors ? 0 : W > 70 ? 2 : 1
  if (sliding) doors = W > 200 ? 3 : 2
  if (boxes) doors = 0
  if (grid && doors) doors = Math.min(doors, grid[0])
  const shelves = grid
    ? 0
    : drawers
      ? doors
        ? Math.max(0, Math.round((H * 0.6) / 60))
        : 0
      : doors
        ? Math.max(1, Math.round(H / 60))
        : Math.max(1, Math.round(H / 36) - 1)
  const base: CaseOptions["base"] =
    grid && /underframe/.test(text)
      ? "legs"
      : grid || wallHung || p.category === "bench"
        ? "none"
        : ["media", "sideboard", "nightstand", "vanity", "counter"].includes(
              p.category
            )
          ? "legs"
          : H > 90
            ? "plinth"
            : "none"
  return {
    grid,
    shelves: flaps || boxes ? 0 : changing ? 1 : shelves,
    doors: flaps ? 0 : doors,
    drawers: flaps ? 0 : drawers,
    flaps,
    base,
    back: !grid,
    rail: p.category === "wardrobe" && !sliding,
    anchor: wallHung
      ? "rail"
      : H >= 75 && p.category !== "counter" && p.category !== "vanity"
        ? "wall"
        : null,
    cushion: p.category === "bench",
    worktop:
      p.category === "counter" ||
      p.category === "vanity" ||
      p.category === "bar" ||
      changing,
    sliding,
    glass,
    boxes,
    basin: p.category === "vanity" && /sink|basin|wash/.test(text),
  }
}

function caseRecipe(k: Builder, p: Product, size: Point3) {
  const [W, D, H] = size
  const o = caseOptions(p, size)
  const t = clamp(Math.min(W, D) * 0.05, 1.2, 1.8)
  const bt = 0.3
  const x0 = -W / 2
  const x1 = W / 2
  const y0 = -D / 2 + (o.back ? bt : 0)
  const y1 = D / 2
  const legH = o.base === "legs" ? clamp(H * 0.14, 6, 14) : 0
  const plinth = o.base === "plinth" ? clamp(H * 0.05, 5, 9) : 0
  const sideZ0 = legH
  const zb = legH + plinth
  const top = o.worktop ? H - 3 : H
  const ix0 = x0 + t
  const ix1 = x1 - t
  const lift = Math.max(H, 60)

  k.step(
    legH ? "Fit the legs to the bottom panel" : "Lay out the bottom panel",
    legH
      ? "Screw the legs into the pre-drilled bottom panel, then press a dowel into each end."
      : "Lay the bottom panel flat and press wooden dowels into both ends.",
    legH ? "screwdriver" : "hands"
  )
  k.box("Bottom panel", "body", [ix0, ix1], [y0, y1], [zb, zb + t], {
    from: [0, 0, lift * 0.5],
    tilt: { axis: "x", angle: 18 },
  })
  if (plinth) {
    k.box("Plinth", "body", [ix0, ix1], [y1 - 4 - t, y1 - 4], [0, plinth], {
      from: [0, D * 0.9, 0],
    })
    k.box("Plinth", "body", [ix0, ix1], [y0 + 2, y0 + 2 + t], [0, plinth], {
      from: [0, -D * 0.9, 0],
    })
  }
  if (legH) {
    const inset = clamp(Math.min(W, D) * 0.1, 3, 7)
    for (const [x, y] of [
      [x0 + inset, y0 + inset],
      [x1 - inset, y0 + inset],
      [x0 + inset, y1 - inset],
      [x1 - inset, y1 - inset],
    ] as const)
      k.rod("Leg", "metal", "z", [x, y, legH / 2], 3.2, legH, {
        from: [0, 0, -legH * 1.6],
        gap: 0.16,
        duration: 0.8,
      })
  }
  const dowels = (z: number) => {
    const list: Part[] = []
    for (const [x, dir] of [
      [ix0, -1],
      [ix1, 1],
    ] as const)
      for (const y of spread(2, y0 + D * 0.2, y1 - D * 0.2))
        list.push(
          k.rod("Wooden dowel", "wood", "x", [x + dir * 0.7, y, z], 0.8, 1.4, {
            from: [dir * 10, 0, 0],
            hardware: true,
          })
        )
    return list
  }
  const bottomDowels = dowels(zb + t / 2)

  k.step(
    "Raise the side panels",
    "Push the sides onto the dowels and turn the cam locks a half turn to pull the joint tight.",
    "screwdriver"
  )
  k.cover(bottomDowels)
  k.box("Side panel", "body", [x0, ix0], [y0, y1], [sideZ0, top], {
    from: [-W * 0.55, 0, 0],
    tilt: { axis: "y", angle: -14 },
  })
  k.box("Side panel", "body", [ix1, x1], [y0, y1], [sideZ0, top], {
    from: [W * 0.55, 0, 0],
    tilt: { axis: "y", angle: 14 },
  })
  for (const x of [ix0 + 2.2, ix1 - 2.2])
    for (const y of spread(2, y0 + D * 0.2, y1 - D * 0.2))
      k.rod("Cam lock", "metal", "z", [x, y, zb + t + 0.25], 1.5, 0.5, {
        from: [0, 0, 8],
        hardware: true,
      })
  const topDowels = dowels(top - t / 2)
  const cavityTop = top - t
  const drawerCols = W > 110 && o.drawers >= 4 ? 2 : 1
  const drawerTop = o.doors ? zb + (cavityTop - zb) * 0.4 : cavityTop
  if (drawerCols === 2)
    k.box(
      "Centre divider",
      "body",
      [-t / 2, t / 2],
      [y0, y1],
      [zb + t, drawerTop],
      { from: [0, D * 1.1, 0] }
    )

  if (o.grid) {
    const [cols, rows] = o.grid
    k.step(
      "Build the grid",
      `Slot ${rows - 1} long shelves and ${cols - 1 ? (cols - 1) * rows : 0} dividers into place on their dowels.`,
      "hands"
    )
    const zs = spread(rows + 1, zb + t, cavityTop + t).slice(1, -1)
    for (const z of zs)
      k.box("Shelf", "body", [ix0, ix1], [y0, y1], [z - t / 2, z + t / 2], {
        from: [0, D * 1.1, 0],
      })
    const levels = [zb + t, ...zs.map((z) => z + t / 2), cavityTop]
    const xs = spread(cols + 1, ix0, ix1).slice(1, -1)
    for (let r = 0; r < rows; r++)
      for (const x of xs)
        k.box(
          "Divider",
          "body",
          [x - t / 2, x + t / 2],
          [y0, y1],
          [levels[r]! + (r ? 0 : 0), levels[r + 1]! - (r < rows - 1 ? t : 0)],
          { from: [0, D * 1.1, 0], gap: 0.22 }
        )
  } else if (o.shelves || (o.drawers && o.doors)) {
    k.step(
      "Fit the shelves",
      "Press four shelf pins into the holes at your chosen height and slide each shelf in from the front.",
      "hands"
    )
    const floor = o.drawers ? drawerTop : zb + t
    if (o.drawers)
      k.box("Fixed shelf", "body", [ix0, ix1], [y0, y1], [floor, floor + t], {
        from: [0, D * 1.2, 0],
      })
    const zs = spread(o.shelves + 2, floor + t, cavityTop).slice(1, -1)
    for (const z of zs) {
      for (const [x, dir] of [
        [ix0, 1],
        [ix1, -1],
      ] as const)
        for (const y of [y0 + D * 0.15, y1 - Math.max(D * 0.15, 7)])
          k.rod(
            "Shelf pin",
            "metal",
            "x",
            [x + dir * 0.6, y, z - 0.5],
            0.6,
            1.2,
            {
              from: [dir * 6, 0, 0],
              hardware: true,
            }
          )
      k.box(
        "Shelf",
        "body",
        [ix0 + 0.2, ix1 - 0.2],
        [y0, y1 - (o.doors ? 5 : 1)],
        [z, z + t],
        {
          from: [0, D * 1.2, 0],
        }
      )
    }
  }

  k.step(
    "Close the top",
    "Lower the top panel onto the dowels and lock it with the cams underneath.",
    "screwdriver"
  )
  k.cover(topDowels)
  k.box("Top panel", "body", [ix0, ix1], [y0, y1], [cavityTop, top], {
    from: [0, 0, lift * 0.45],
    tilt: { axis: "y", angle: 10 },
  })
  if (o.worktop)
    k.box("Worktop", "front", [x0 - 1, x1 + 1], [y0 - 0.5, y1 + 2], [top, H], {
      from: [0, 0, lift * 0.4],
    })
  if (o.basin) {
    k.step(
      "Set the basin and faucet",
      "Bed the basin in silicone on the worktop, then fit the faucet and connect the trap.",
      "hands"
    )
    const bw = Math.min(W * 0.55, 50)
    const bd = Math.min(D * 0.7, 36)
    k.box(
      "Basin",
      "shade",
      [-bw / 2, bw / 2],
      [-bd / 2 + 2, bd / 2 + 2],
      [H, H + 5],
      {
        from: [0, 0, 24],
      }
    )
    k.rod("Faucet", "metal", "z", [0, -bd / 2 - 2, H + 7], 2.2, 14, {
      from: [0, 0, 18],
      hardware: true,
    })
  }

  if (o.back) {
    k.step(
      "Nail on the back panel",
      "Check the frame is square, lay the back panel over the rear edges and nail it all round.",
      "hammer"
    )
    k.box(
      "Back panel",
      "body",
      [x0 + 0.4, x1 - 0.4],
      [-D / 2, -D / 2 + bt],
      [sideZ0 + 0.4, top - 0.4],
      {
        from: [0, -D * 1.1, 0],
        tilt: { axis: "x", angle: -16 },
      }
    )
    k.pause(0.5)
    const nails = clamp(Math.round((W + H) / 18), 6, 18)
    const ring: Point3[] = []
    for (const x of spread(Math.ceil(nails / 4) + 1, x0 + 3, x1 - 3))
      ring.push([x, 0, top - t / 2], [x, 0, zb + t / 2])
    for (const z of spread(Math.floor(nails / 4) + 1, zb + 6, top - 6))
      ring.push([x0 + t / 2, 0, z], [x1 - t / 2, 0, z])
    for (const [x, , z] of ring)
      k.rod(
        "Nail",
        "metal",
        "y",
        [x, -D / 2 - 0.35, z],
        0.7,
        0.4,
        {
          from: [0, -6, 0],
          hardware: true,
          gap: 0.05,
        },
        8
      )
  }

  if (o.rail) {
    k.step(
      "Hang the clothes rail",
      "Screw the rail brackets under the top panel and drop the rail into them.",
      "screwdriver"
    )
    const z = cavityTop - 7
    for (const x of [ix0 + 1, ix1 - 1])
      k.block("Rail bracket", "metal", [x, 0, z + 3.7], [2, 3, 5], {
        from: [0, D * 0.5, 0],
        hardware: true,
      })
    if (drawerCols === 2 && drawerTop >= z - 2)
      for (const [a, b] of [
        [ix0 + 0.1, -t / 2 - 0.2],
        [t / 2 + 0.2, ix1 - 0.1],
      ])
        k.rod("Clothes rail", "metal", "x", [(a + b) / 2, 0, z], 2.4, b - a, {
          from: [0, D * 0.9, -6],
        })
    else
      k.rod("Clothes rail", "metal", "x", [0, 0, z], 2.4, ix1 - ix0 - 0.2, {
        from: [0, D * 0.9, -6],
      })
  }

  const fronts: { z0: number; z1: number }[] = []
  if (o.drawers) {
    const cols = drawerCols
    const rows = Math.ceil(o.drawers / cols)
    const bands = spread(rows + 1, zb + t, drawerTop)
    const colX = spread(cols + 1, ix0, ix1)
    k.step(
      `Assemble ${o.drawers === 1 ? "the drawer" : `the ${o.drawers} drawers`}`,
      "Join the drawer sides to the front, slide the bottom into its groove and fix the back.",
      "screwdriver"
    )
    const drawers: Part[][] = []
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (drawers.length >= o.drawers) break
        const z0 = bands[r]! + 0.3
        const z1 = bands[r + 1]! - 0.3
        const dx0 = colX[c]! + (c ? t / 2 + 0.15 : 0.3)
        const dx1 = colX[c + 1]! - (c < cols - 1 ? t / 2 + 0.15 : 0.3)
        const bh = Math.max(4, (z1 - z0) * 0.72)
        const sy0 = y0 + 3
        const sy1 = y1 - t
        const fly = (dx: number, dy: number, dz: number): Motion => ({
          from: [dx, dy, dz],
          gap: 0.12,
          duration: 0.8,
        })
        const set = [
          k.box(
            "Drawer side",
            "body",
            [dx0 + 1, dx0 + 1 + t * 0.7],
            [sy0, sy1],
            [z0 + 0.6, z0 + 0.6 + bh],
            fly(-16, 0, 0)
          ),
          k.box(
            "Drawer side",
            "body",
            [dx1 - 1 - t * 0.7, dx1 - 1],
            [sy0, sy1],
            [z0 + 0.6, z0 + 0.6 + bh],
            fly(16, 0, 0)
          ),
          k.box(
            "Drawer bottom",
            "body",
            [dx0 + 1 + t * 0.7, dx1 - 1 - t * 0.7],
            [sy0, sy1],
            [z0 + 0.6, z0 + 1],
            fly(0, 0, -14)
          ),
          k.box(
            "Drawer back",
            "body",
            [dx0 + 1 + t * 0.7, dx1 - 1 - t * 0.7],
            [sy0, sy0 + t * 0.7],
            [z0 + 1, z0 + 0.6 + bh * 0.9],
            fly(0, -14, 0)
          ),
          k.box(
            "Drawer front",
            "front",
            [dx0, dx1],
            [sy1, y1],
            [z0, z1],
            fly(0, 18, 0)
          ),
        ]
        fronts.push({ z0, z1 })
        set.push(
          k.rod(
            "Knob",
            "metal",
            "y",
            [(dx0 + dx1) / 2, y1 + 1, z1 - Math.min(5, (z1 - z0) / 3)],
            2.2,
            2,
            {
              from: [0, 8, 0],
              hardware: true,
            }
          )
        )
        drawers.push(set)
        k.pause(0.1)
      }
    k.step(
      "Fit the runners and slide the drawers in",
      "Screw a runner to each side of the cabinet, then push every drawer home until it clicks.",
      "screwdriver"
    )
    const edges: [number, number][] = []
    for (let c = 0; c < cols; c++)
      edges.push(
        [c ? colX[c]! + t / 2 : colX[c]!, 1],
        [c < cols - 1 ? colX[c + 1]! - t / 2 : colX[c + 1]!, -1]
      )
    for (const z0 of [...new Set(fronts.map((f) => f.z0))])
      for (const [x, dir] of edges)
        k.box(
          "Drawer runner",
          "metal",
          [dir > 0 ? x : x - 0.6, dir > 0 ? x + 0.6 : x],
          [y0 + 4, y1 - t - 1],
          [z0 + 0.6, z0 + 2],
          {
            from: [dir * 8, 0, 0],
            hardware: true,
          }
        )
    k.pause(0.3)
    drawers.forEach((set, i) => {
      k.carry(
        set,
        { from: [0, D * 0.62, 0], duration: 1 },
        i < drawers.length - 1 ? 0.28 : 0.3
      )
    })
  }

  if (o.flaps) {
    k.step(
      "Hang the tilting compartments",
      "Clip each compartment onto its pivot fittings and tip it closed.",
      "screwdriver"
    )
    const bands = spread(o.flaps + 1, zb + t, cavityTop)
    for (let i = 0; i < o.flaps; i++) {
      const z0 = bands[i]! + 0.3
      const z1 = bands[i + 1]! - 0.3
      k.box(
        "Compartment front",
        "front",
        [ix0 + 0.2, ix1 - 0.2],
        [y1 - t, y1],
        [z0, z1],
        {
          swing: { axis: "x", pivot: [0, y1, z0], angle: 38 },
          duration: 1.3,
          gap: 0.5,
        }
      )
      k.rod("Knob", "metal", "y", [0, y1 + 1, z1 - 3], 2.2, 2, {
        swing: { axis: "x", pivot: [0, y1, z0], angle: 38 },
        hardware: true,
        duration: 1.3,
      })
    }
  }

  if (o.boxes) {
    const [cols, rows] = o.boxes
    k.step(
      `Slide in the ${cols * rows} boxes`,
      "Each box rides on a pair of rails. Slide them in from the front at whatever height suits.",
      "hands"
    )
    const xs = spread(cols + 1, ix0, ix1)
    const zs = spread(rows + 1, zb + t, cavityTop)
    for (let r = rows - 1; r >= 0; r--)
      for (let c = 0; c < cols; c++)
        k.box(
          "Storage box",
          "fabric",
          [xs[c]! + 1, xs[c + 1]! - 1],
          [y0 + 2, y1 + 0.5],
          [zs[r]! + 0.8, zs[r + 1]! - 1.2],
          { from: [0, D * 0.9, 0], gap: 0.2, duration: 0.9 }
        )
  }

  if (o.doors && o.sliding) {
    k.step(
      `Hang the ${o.doors} sliding doors`,
      "Screw the top and bottom tracks to the frame, then lift each door into the top track and drop it onto the bottom one.",
      "screwdriver"
    )
    const z0 = zb + 0.3
    const z1 = top - 0.3
    for (const z of [z1 - 1.5, z0 + 0.3])
      k.box(
        "Track",
        "metal",
        [x0, x1],
        [y1, y1 + 2 * t + 0.6],
        [z - 0.6, z + 0.6],
        {
          from: [0, 8, 0],
          hardware: true,
        }
      )
    const lap = 2
    const dw = (W + lap * (o.doors - 1)) / o.doors
    for (let i = 0; i < o.doors; i++) {
      const a = x0 + i * (dw - lap)
      const lane = i % 2
      const y = y1 + 0.2 + lane * (t + 0.3)
      k.box(
        o.glass ? "Glass door" : "Sliding door",
        o.glass ? "glass" : "front",
        [a, a + dw],
        [y, y + t],
        [z0 + 1.1, z1 - 2.4],
        {
          from: [(i < o.doors / 2 ? -1 : 1) * W * 0.6, 0, 0],
          gap: 0.5,
          duration: 1.4,
        }
      )
    }
  } else if (o.doors) {
    k.step(
      o.doors === 1 ? "Hang the door" : `Hang the ${o.doors} doors`,
      "Screw the hinge plates to the sides, clip the doors on and adjust until the gaps line up.",
      "screwdriver"
    )
    const gridRows = o.grid ? o.grid[1] : 0
    const z0 = o.drawers
      ? fronts.reduce((m, f) => Math.max(m, f.z1), zb) + 0.6
      : zb + (o.base === "plinth" ? 0 : 0.3)
    const z1 = o.grid
      ? zb + t + (cavityTop - zb - t) / gridRows - t - 0.3
      : top - 0.3
    const widths = o.grid
      ? spread(o.doors + 1, ix0 + 0.3, ix1 - 0.3)
      : spread(o.doors + 1, x0 + 0.2, x1 - 0.2)
    for (let i = 0; i < o.doors; i++) {
      const left = o.doors === 1 || i < o.doors / 2
      const a = widths[i]! + (i ? 0.15 : 0)
      const b = widths[i + 1]! - (i < o.doors - 1 ? 0.15 : 0)
      const hingeX = left ? a : b
      const sideX = left ? ix0 + 0.5 : ix1 - 0.5
      const outer = !o.grid && (i === 0 || i === o.doors - 1)
      for (const z of outer
        ? spread(z1 - z0 > 120 ? 3 : 2, z0 + 10, z1 - 10)
        : [])
        k.block("Hinge", "metal", [sideX, y1 - 2.5, z], [1, 4.5, 3.5], {
          from: [left ? 6 : -6, 6, 0],
          hardware: true,
        })
      const swing = {
        axis: "z" as const,
        pivot: [hingeX, y1, 0] as Point3,
        angle: left ? 100 : -100,
      }
      k.box(
        o.glass ? "Glass door" : "Door",
        o.glass ? "glass" : "front",
        [a, b],
        [y1, y1 + t],
        [z0, z1],
        {
          from: [left ? -10 : 10, D * 0.5, 0],
          swing,
          duration: 1.6,
          gap: 0.4,
        }
      )
      k.rod(
        "Knob",
        "metal",
        "y",
        [left ? b - 3 : a + 3, y1 + t + 1, (z0 + z1) / 2],
        2.2,
        2,
        {
          from: [left ? -10 : 10, D * 0.5, 0],
          swing,
          hardware: true,
          duration: 1.6,
        }
      )
    }
  }

  if (o.cushion) {
    k.step(
      "Add the seat cushion",
      "Lay the cushion on top and press the hook-and-loop strips down."
    )
    k.box(
      "Seat cushion",
      "fabric",
      [x0 + 1, x1 - 1],
      [-D / 2 + 1, D / 2 - 1],
      [H, H + 5],
      {
        from: [0, 0, 30],
      }
    )
  }

  if (o.anchor) {
    k.step(
      o.anchor === "rail"
        ? "Hang it on the suspension rail"
        : "Fix it to the wall",
      o.anchor === "rail"
        ? "Level the suspension rail on the wall and hook the cabinet onto it."
        : "Screw the anti-tip fitting to the back of the cabinet, just under the top, and to the wall. Use screws suited to your wall.",
      "screwdriver"
    )
    for (const x of o.anchor === "rail" ? [ix0 + 6, ix1 - 6] : [0])
      k.block(
        o.anchor === "rail" ? "Suspension fitting" : "Wall anchor",
        "metal",
        o.anchor === "rail"
          ? [x, -D / 2 - 0.4, top - 2]
          : [x, -D / 2 - 0.25, o.back ? top - t - 3 : top - 2],
        o.anchor === "rail" ? [4, 0.8, 3] : [4, 0.5, 4],
        { from: [0, -10, 4], hardware: true }
      )
  }
}

function tableRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const text = titleOf(p)
  const blurb = blurbOf(p)
  const model = p.model ?? ""
  const tt = clamp(H * 0.06, 2, 5)
  const round =
    (model === "tableRound" || /round|pedestal/.test(blurb)) &&
    Math.abs(W - D) < 12
  const pedestal =
    round ||
    (/pedestal/.test(blurb) && !/legs/.test(blurb)) ||
    /docksta/.test(text)
  const standing = /sit\/stand|sit-stand|gaming desk|standing desk/.test(text)
  const kallax = p.category === "desk" && /kallax/.test(text)
  const told = countIn(blurb, "drawers?")
  const drawerUnit =
    p.category === "desk" &&
    !kallax &&
    (/alex|helmer|drawer unit|with drawers|desk with storage/.test(text) ||
      (told !== null && told >= 2))
  const drawer =
    !drawerUnit &&
    ((p.category === "desk" && /drawer/.test(text)) ||
      model === "sideTableDrawers" ||
      (p.category === "side-table" && /drawer/.test(blurb)) ||
      /dressing table/.test(text))
  const glassTop = /Glass/.test(model) || p.materials[0] === "glass"
  const metalLegs =
    !pedestal &&
    !standing &&
    (/adils|olov|krille|linnmon|lagkapten|tillslag|trotten|mittcirkel|vittsjö|vittsjo/.test(
      text
    ) ||
      /metal legs|steel legs|metallic legs/.test(blurb) ||
      (metallic(p) && !wooden(p)))
  const extendable = /extendable|extending|drop-leaf|gateleg/.test(text)
  const apron =
    !metalLegs &&
    !pedestal &&
    !standing &&
    ["dining-table", "desk", "bar", "bench"].includes(p.category) &&
    W >= 70
  const shelf =
    ["coffee-table", "side-table"].includes(p.category) &&
    /lack|shelf|storage/.test(text)
  const leg = metalLegs
    ? clamp(Math.min(W, D) * 0.05, 2.6, 4.5)
    : clamp(Math.min(W, D) * 0.07, 3, 6)
  const inset = pedestal ? 0 : metalLegs ? leg * 0.8 : leg * 0.3
  const zTop = H - tt
  const lx0 = -W / 2 + inset
  const lx1 = W / 2 - inset - leg
  const ly0 = -D / 2 + inset
  const ly1 = D / 2 - inset - leg
  const unitW = drawerUnit
    ? clamp(W * 0.3, 30, 42)
    : kallax
      ? clamp(W * 0.45, 40, 80)
      : 0
  const corners: [number, number][] = unitW
    ? [
        [lx1, ly0],
        [lx1, ly1],
      ]
    : [
        [lx0, ly0],
        [lx1, ly0],
        [lx0, ly1],
        [lx1, ly1],
      ]
  const screws: Part[] = []

  if (unitW) {
    const ux0 = -W / 2 + 1
    const ux1 = ux0 + unitW
    const ut = 1.6
    const uy0 = -D / 2 + 2
    const uy1 = D / 2 - 2
    if (kallax) {
      k.step(
        "Build the KALLAX unit",
        "Assemble the shelf unit that carries one end of the top: bottom, sides, shelves and the top panel.",
        "screwdriver"
      )
      k.box("Bottom panel", "body", [ux0 + ut, ux1 - ut], [uy0, uy1], [0, ut], {
        from: [0, 0, 30],
      })
      k.box("Side panel", "body", [ux0, ux0 + ut], [uy0, uy1], [0, zTop], {
        from: [-30, 0, 0],
      })
      k.box("Side panel", "body", [ux1 - ut, ux1], [uy0, uy1], [0, zTop], {
        from: [30, 0, 0],
      })
      const zs = spread(
        Math.max(2, Math.round(zTop / 39)) + 1,
        ut,
        zTop - ut
      ).slice(1, -1)
      for (const z of zs)
        k.box(
          "Shelf",
          "body",
          [ux0 + ut, ux1 - ut],
          [uy0, uy1],
          [z - ut / 2, z + ut / 2],
          { from: [0, D, 0] }
        )
      if (unitW > 60) {
        const levels = [ut, ...zs.map((z) => z + ut / 2), zTop - ut]
        for (let r = 0; r + 1 < levels.length; r++)
          k.box(
            "Divider",
            "body",
            [(ux0 + ux1) / 2 - ut / 2, (ux0 + ux1) / 2 + ut / 2],
            [uy0, uy1],
            [levels[r]!, levels[r + 1]! - (r + 2 < levels.length ? ut : 0)],
            { from: [0, D, 0], gap: 0.2 }
          )
      }
      k.box(
        "Top panel",
        "body",
        [ux0 + ut, ux1 - ut],
        [uy0, uy1],
        [zTop - ut, zTop],
        { from: [0, 0, 24] }
      )
    } else {
      const n = clamp(told ?? Math.round(zTop / 15), 2, 6)
      k.step(
        `Build the drawer unit with ${n} drawers`,
        "Join the unit's sides to its bottom and top, fit the runners and slide in the drawers.",
        "screwdriver"
      )
      k.box("Bottom panel", "body", [ux0 + ut, ux1 - ut], [uy0, uy1], [0, ut], {
        from: [0, 0, 30],
      })
      k.box("Side panel", "body", [ux0, ux0 + ut], [uy0, uy1], [0, zTop - 1], {
        from: [-30, 0, 0],
      })
      k.box("Side panel", "body", [ux1 - ut, ux1], [uy0, uy1], [0, zTop - 1], {
        from: [30, 0, 0],
      })
      k.box(
        "Back panel",
        "body",
        [ux0 + 0.3, ux1 - 0.3],
        [uy0 - 0.3, uy0],
        [0.3, zTop - 1.3],
        { from: [0, -20, 0] }
      )
      k.box(
        "Top panel",
        "body",
        [ux0 + ut, ux1 - ut],
        [uy0, uy1],
        [zTop - 1 - ut, zTop - 1],
        { from: [0, 0, 20] }
      )
      const zs = spread(n + 1, ut + 0.4, zTop - 1 - ut)
      for (let i = n - 1; i >= 0; i--) {
        k.box(
          "Drawer",
          "body",
          [ux0 + ut + 0.6, ux1 - ut - 0.6],
          [uy0 + 2, uy1 - ut],
          [zs[i]! + 0.8, zs[i + 1]! - 1.4],
          { from: [0, D * 0.6, 0], gap: 0.1, duration: 0.8 }
        )
        k.box(
          "Drawer front",
          "front",
          [ux0 + ut + 0.2, ux1 - ut - 0.2],
          [uy1 - ut, uy1],
          [zs[i]! + 0.3, zs[i + 1]! - 0.3],
          { from: [0, D * 0.6, 0], gap: 0.3, duration: 0.8 }
        )
      }
    }
  }

  if (pedestal) {
    k.step(
      "Bolt the column to the foot",
      "Stand the foot on the floor and bolt the column down through its centre.",
      "hex key"
    )
    const footR = clamp(Math.min(W, D) * 0.28, 12, 40)
    const col = clamp(Math.min(W, D) * 0.1, 5, 14)
    k.rod(
      "Foot",
      "metal",
      "z",
      [0, 0, 1.5],
      footR * 2,
      3,
      { from: [0, 0, 16] },
      40,
      0.85
    )
    k.rod(
      "Column",
      "metal",
      "z",
      [0, 0, 3 + (zTop - 5) / 2],
      col,
      zTop - 5,
      { from: [0, 0, 40] },
      20
    )
    for (let i = 0; i < 4; i++) {
      const r = (i * Math.PI) / 2 + Math.PI / 4
      k.rod(
        "Allen bolt",
        "metal",
        "z",
        [Math.cos(r) * col * 0.8, Math.sin(r) * col * 0.8, 3.4],
        1.2,
        0.8,
        { from: [0, 0, 8], hardware: true },
        10
      )
    }
    k.rod(
      "Top plate",
      "metal",
      "z",
      [0, 0, zTop - 1],
      col * 2.4,
      2,
      { from: [0, 0, 20], hardware: true },
      20
    )
  } else if (standing) {
    k.step(
      "Assemble the frame",
      "Bolt a foot to each lift column, then join the columns with the cross beam.",
      "hex key"
    )
    const colX0 = unitW ? -W / 2 + unitW + 6 : lx0 + 4
    for (const x of [colX0, lx1 - 4]) {
      k.box(
        "Foot",
        "metal",
        [x - 3.5, x + 3.5],
        [-D / 2 + 6, D / 2 - 6],
        [0, 3],
        { from: [0, 0, 16] }
      )
      k.box(
        "Lift column",
        "metal",
        [x - 4, x + 4],
        [-3.5, 3.5],
        [3, zTop - 2],
        { from: [0, 0, 30] }
      )
      for (const y of [-D / 2 + 9, D / 2 - 9])
        k.rod(
          "Allen bolt",
          "metal",
          "z",
          [x, y, 3.4],
          1.3,
          0.8,
          { from: [0, 0, 8], hardware: true },
          10
        )
    }
    k.box(
      "Cross beam",
      "metal",
      [colX0 + 4.2, lx1 - 8.2],
      [-3, 3],
      [zTop - 6, zTop - 2],
      { from: [0, 0, 20] }
    )
  } else {
    k.step(
      metalLegs ? "Screw the leg plates on" : "Stand the legs",
      metalLegs
        ? "Screw a mounting plate to each corner of the underside, then turn each leg into its plate."
        : "Screw a double-ended screw into the top of each leg and stand the legs on their felt glides.",
      metalLegs ? "screwdriver" : "hands"
    )
    for (const [x, y] of corners) {
      if (metalLegs) {
        k.block(
          "Leg plate",
          "metal",
          [x + leg / 2, y + leg / 2, zTop - 0.5],
          [6, 6, 1],
          { from: [0, 0, -10], hardware: true, gap: 0.08 }
        )
        k.rod(
          "Leg",
          "metal",
          "z",
          [x + leg / 2, y + leg / 2, (zTop - 1) / 2],
          leg,
          zTop - 1,
          {
            from: [x < 0 ? -W * 0.2 : W * 0.2, y < 0 ? -D * 0.25 : D * 0.25, 0],
            gap: 0.22,
          },
          14
        )
      } else
        k.box("Leg", "body", [x, x + leg], [y, y + leg], [0, zTop], {
          from: [
            x < 0 ? -W * 0.25 : W * 0.25,
            y < 0 ? -D * 0.3 : D * 0.3,
            H * 0.2,
          ],
          tilt: { axis: x < 0 ? "y" : "x", angle: 12 },
          gap: 0.25,
        })
    }
    if (!metalLegs)
      for (const [x, y] of corners)
        screws.push(
          k.rod(
            "Double-ended screw",
            "metal",
            "z",
            [x + leg / 2, y + leg / 2, zTop + 1.2],
            0.8,
            2.4,
            {
              from: [0, 0, 10],
              hardware: true,
            }
          )
        )
  }

  if (apron) {
    k.step(
      "Join the rails",
      "Slot the rails between the legs and tighten the corner brackets with the hex key.",
      "hex key"
    )
    const ah = clamp(H * 0.11, 5, 9)
    const ax0 = unitW ? -W / 2 + unitW + 1 : lx0 + leg
    k.box(
      "Long rail",
      "body",
      [ax0, lx1],
      [ly0 + leg * 0.2, ly0 + leg * 0.6],
      [zTop - ah, zTop],
      { from: [0, -D * 0.6, 0] }
    )
    k.box(
      "Long rail",
      "body",
      [ax0, lx1],
      [ly1 + leg * 0.4, ly1 + leg * 0.8],
      [zTop - ah, zTop],
      { from: [0, D * 0.6, 0] }
    )
    if (!unitW)
      k.box(
        "Short rail",
        "body",
        [lx0 + leg * 0.2, lx0 + leg * 0.6],
        [ly0 + leg, ly1],
        [zTop - ah, zTop],
        { from: [-W * 0.5, 0, 0] }
      )
    k.box(
      "Short rail",
      "body",
      [lx1 + leg * 0.4, lx1 + leg * 0.8],
      [ly0 + leg, ly1],
      [zTop - ah, zTop],
      { from: [W * 0.5, 0, 0] }
    )
    for (const [x, y] of corners)
      k.block(
        "Corner bracket",
        "metal",
        [
          x + leg / 2 + (x < 0 ? leg : -leg),
          y + leg / 2 + (y < 0 ? leg : -leg),
          zTop - ah / 2,
        ],
        [3, 3, ah * 0.6],
        {
          from: [0, 0, -12],
          hardware: true,
        }
      )
  }

  if (shelf) {
    k.step(
      "Fit the lower shelf",
      "Screw the shelf supports to the inside of the legs and lay the shelf on them.",
      "screwdriver"
    )
    const z = clamp(H * 0.22, 8, 16)
    for (const [x, y] of corners)
      k.rod(
        "Shelf support",
        "metal",
        "z",
        [x + leg / 2 + (x < 0 ? leg * 0.8 : -leg * 0.8), y + leg / 2, z - 0.8],
        1.2,
        1.6,
        {
          from: [0, 0, -8],
          hardware: true,
        }
      )
    k.box(
      "Shelf",
      glassTop ? "glass" : "body",
      [lx0 + leg, lx1],
      [ly0, ly1 + leg],
      [z, z + 1.6],
      {
        from: [0, 0, H * 0.9],
      }
    )
  }

  k.step(
    pedestal
      ? "Lower the top onto the column"
      : extendable
        ? "Lay on the two halves of the top"
        : "Lower the tabletop",
    pedestal
      ? "Set the top on the plate and screw it down from underneath."
      : extendable
        ? "Lay each half on its runners, then pull them apart to drop in the extension leaf."
        : metalLegs || standing
          ? "Lay the top on the frame and screw it down from underneath. Two people keep it level."
          : "Turn the top onto the screws by hand. Two people keep it level.",
    pedestal || metalLegs || standing ? "screwdriver" : "hands"
  )
  k.cover(screws)
  const topFinish = glassTop ? "glass" : "body"
  if (round)
    k.rod(
      "Tabletop",
      topFinish,
      "z",
      [0, 0, zTop + tt / 2],
      Math.min(W, D),
      tt,
      {
        from: [0, 0, H * 0.55],
        tilt: { axis: "x", angle: 14 },
      },
      40
    )
  else if (extendable) {
    const leaf = clamp(W * 0.25, 20, 50)
    const half = (W - leaf) / 2
    k.box(
      "Tabletop half",
      topFinish,
      [-W / 2, -W / 2 + half],
      [-D / 2, D / 2],
      [zTop, H],
      { from: [leaf / 2, 0, H * 0.4], gap: 0.3 }
    )
    k.box(
      "Tabletop half",
      topFinish,
      [W / 2 - half, W / 2],
      [-D / 2, D / 2],
      [zTop, H],
      { from: [-leaf / 2, 0, H * 0.4], gap: 0.3 }
    )
    k.pause(0.4)
    k.box(
      "Extension leaf",
      topFinish,
      [-leaf / 2, leaf / 2],
      [-D / 2, D / 2],
      [zTop, H],
      { from: [0, 0, H * 0.5], tilt: { axis: "y", angle: 16 } }
    )
  } else
    k.box("Tabletop", topFinish, [-W / 2, W / 2], [-D / 2, D / 2], [zTop, H], {
      from: [0, 0, H * 0.55],
      tilt: { axis: "x", angle: 14 },
    })

  if (drawer) {
    k.step(
      "Slide in the drawer",
      "Screw the runners under the top and push the drawer in until it stops.",
      "screwdriver"
    )
    const dw = Math.min(W * 0.4, 50)
    const dh = clamp(H * 0.1, 6, 10)
    k.box(
      "Drawer",
      "body",
      [-dw / 2, dw / 2],
      [-D / 2 + 6, D / 2 - 1.8],
      [zTop - dh, zTop - 0.6],
      {
        from: [0, D * 0.7, 0],
      }
    )
    k.box(
      "Drawer front",
      "front",
      [-dw / 2 - 1, dw / 2 + 1],
      [D / 2 - 1.8, D / 2],
      [zTop - dh - 0.5, zTop - 0.3],
      {
        from: [0, D * 0.7, 0],
        gap: 0.3,
      }
    )
  }
}

function shellChairRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const text = titleOf(p)
  const stool = /stool/.test(text)
  const hasBack = !stool || /backrest/.test(text)
  const seatZ = hasBack ? clamp(H * 0.56, 40, H - 20) : H - 3
  const leg = clamp(W * 0.05, 1.8, 2.6)
  const shell = shellFinish(p)
  k.step(
    "Screw the legs to the seat",
    "Turn the seat upside down and bolt each leg to the threaded inserts underneath.",
    "hex key"
  )
  const corners: [number, number][] = [
    [-W / 2 + 4, -D / 2 + 5],
    [W / 2 - 4, -D / 2 + 5],
    [-W / 2 + 4, D / 2 - 3],
    [W / 2 - 4, D / 2 - 3],
  ]
  for (const [x, y] of corners)
    k.rod(
      "Leg",
      "metal",
      "z",
      [x * 0.92, y * 0.92, (seatZ - 2.5) / 2],
      leg,
      seatZ - 2.5,
      {
        from: [x * 0.4, y * 0.4, -10],
        tilt: { axis: x < 0 ? "y" : "x", angle: 10 },
        gap: 0.25,
      },
      12
    )
  for (const [x, y] of corners)
    k.rod(
      "Allen bolt",
      "metal",
      "x",
      [x * 0.92 + (x < 0 ? 1 : -1) * (leg / 2 + 0.45), y * 0.92, seatZ - 4],
      1.2,
      0.8,
      {
        from: [x < 0 ? 6 : -6, 0, 0],
        hardware: true,
      },
      10
    )
  if (stool) {
    const rz = clamp(seatZ * 0.35, 14, 30)
    const fx: [number, number] = [
      (-W / 2 + 4) * 0.92 + leg / 2 + 0.2,
      (W / 2 - 4) * 0.92 - leg / 2 - 0.2,
    ]
    for (const y of [(D / 2 - 3) * 0.92, (-D / 2 + 5) * 0.92])
      k.box("Foot rest", "metal", fx, [y - 0.9, y + 0.9], [rz, rz + 1.8], {
        from: [0, y > 0 ? 10 : -10, 0],
      })
  }
  k.step(
    hasBack ? "Clip on the backrest" : "Fit the seat pad",
    hasBack
      ? "Hook the backrest shell onto the seat and press until it clicks."
      : "Press the pad onto the seat.",
    "hands"
  )
  k.box(
    "Seat shell",
    shell,
    [-W / 2 + 1, W / 2 - 1],
    [-D / 2 + (hasBack ? 3 : 1), D / 2 - 1],
    [seatZ - 2.5, seatZ],
    {
      from: [0, 0, 20],
      tilt: { axis: "x", angle: 10 },
      gap: 0.3,
    }
  )
  if (hasBack)
    k.block(
      "Backrest shell",
      shell,
      [0, -D / 2 + 4.2, (seatZ + H) / 2 + 1],
      [W - 4, 2.4, H - seatZ - 2],
      { rot: { axis: "x", angle: 7 }, from: [0, -18, 8] }
    )
}

function poangRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const seatZ = clamp(H * 0.4, 30, 44)
  const rail = 2.6
  const backY0 = D / 2 - 6
  const backZ0 = seatZ + 2
  const backY1 = -D / 2 + 6
  const back = Math.hypot(backY0 - backY1, H - backZ0)
  const lean = (Math.atan2(backY0 - backY1, H - backZ0) * 180) / Math.PI
  const frontY0 = D / 2 - 11
  const frontY1 = D / 2 - 6
  const front = Math.hypot(frontY1 - frontY0, seatZ - 4.2)
  const frontLean = (Math.atan2(frontY1 - frontY0, seatZ - 4.2) * 180) / Math.PI
  k.step(
    "Lay out the two side frames",
    "Each bent-wood side is one piece. Lay them on the floor, runners down, facing each other.",
    "hands"
  )
  for (const dir of [-1, 1]) {
    const x = dir * (W / 2 - rail / 2 - 1)
    k.box(
      "Side frame runner",
      "body",
      [x - rail / 2, x + rail / 2],
      [-D / 2 + 2, D / 2 - 10],
      [0, 3],
      {
        from: [dir * W * 0.5, 0, 0],
        gap: 0.2,
      }
    )
    k.block(
      "Side frame front",
      "body",
      [x, (frontY0 + frontY1) / 2, (4.2 + seatZ) / 2],
      [rail, 3, front],
      {
        rot: { axis: "x", angle: -frontLean },
        from: [dir * W * 0.5, 0, 0],
        gap: 0.2,
      }
    )
    k.block(
      "Side frame back",
      "body",
      [x, (backY0 + backY1) / 2, (backZ0 + H) / 2],
      [rail, 3, back],
      {
        rot: { axis: "x", angle: lean },
        from: [dir * W * 0.5, 0, 0],
        gap: 0.35,
      }
    )
  }
  k.step(
    "Join the sides with the cross rails",
    "Push the front, rear and top rails between the sides and tighten the bolts with the hex key.",
    "hex key"
  )
  const span: [number, number] = [-W / 2 + rail + 1, W / 2 - rail - 1]
  k.box(
    "Front rail",
    "body",
    span,
    [D / 2 - 8.5, D / 2 - 5.5],
    [seatZ - 3, seatZ],
    { from: [0, 20, 0] }
  )
  k.box("Rear rail", "body", span, [-D / 2 + 2, -D / 2 + 5], [0, 3], {
    from: [0, -20, 0],
  })
  k.box(
    "Top rail",
    "body",
    span,
    [-D / 2 + 4.5, -D / 2 + 7.5],
    [H - 5, H - 2],
    { from: [0, -20, 10] }
  )
  for (const dir of [-1, 1])
    for (const [y, z] of [
      [D / 2 - 7, seatZ - 1.5],
      [-D / 2 + 3.5, 1.5],
      [-D / 2 + 6, H - 3.5],
    ] as const)
      k.rod(
        "Allen bolt",
        "metal",
        "x",
        [dir * (W / 2 - 0.6), y, z],
        1.3,
        0.8,
        {
          from: [dir * 8, 0, 0],
          hardware: true,
        },
        10
      )
  k.step(
    "Tie on the cushion",
    "Lay the cushion over the frame and tie its straps around the top rail and under the seat.",
    "hands"
  )
  k.box(
    "Seat cushion",
    "fabric",
    [-W / 2 + rail + 2, W / 2 - rail - 2],
    [-D / 2 + 12, D / 2 - 5],
    [seatZ, seatZ + 6],
    {
      from: [0, 0, 30],
      tilt: { axis: "x", angle: 12 },
    }
  )
  k.block(
    "Back cushion",
    "fabric",
    [0, -D / 2 + 9 + (D - 10) * 0.35, seatZ + 6 + (H - seatZ - 8) / 2],
    [W - 2 * rail - 4, 6, H - seatZ - 8],
    { rot: { axis: "x", angle: lean }, from: [0, 16, 12] }
  )
}

function poufRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const storage = /storage/.test(titleOf(p))
  k.step(
    storage ? "Unfold the base" : "Unpack and fluff it up",
    storage
      ? "Pop the folded base open and press the bottom panel into place."
      : "Take it out of the bag and let the filling recover for a few hours.",
    "hands"
  )
  if (storage) {
    k.box("Base", "fabric", [-W / 2, W / 2], [-D / 2, D / 2], [0, H - 4], {
      from: [0, 0, 20],
    })
    k.step("Fit the lid", "Lay the padded lid on top.", "hands")
    k.box("Lid", "fabric", [-W / 2, W / 2], [-D / 2, D / 2], [H - 4, H], {
      from: [0, 0, 24],
    })
  } else
    k.rod(
      "Pouf",
      "fabric",
      "z",
      [0, 0, H / 2],
      Math.min(W, D),
      H,
      { from: [0, 0, 24] },
      24,
      0.92
    )
}

function chairRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const text = titleOf(p)
  const stool = /stool/.test(text)
  const arms = /armchair|lounge chair|with armrests/.test(text)
  const hasBack = !stool || /backrest/.test(text)
  const seatZ = hasBack ? clamp(H * 0.56, 40, H - 20) : H - 3
  const seatT = 3
  const leg = clamp(W * 0.07, 2.4, 4.2)
  const x0 = -W / 2 + 1
  const x1 = W / 2 - 1 - leg
  const y0 = -D / 2 + 1
  const y1 = D / 2 - 1 - leg
  const rz = clamp(seatZ * 0.3, 12, 30)
  const cushion = /fabric|upholster|cushion|polyester|foam/.test(
    p.materials.join(" ").toLowerCase()
  )

  k.step(
    "Join the front legs",
    "Push the front stretcher onto its dowels between the two front legs.",
    "hands"
  )
  k.box(
    "Front leg",
    "body",
    [x0, x0 + leg],
    [y1, y1 + leg],
    [0, seatZ - seatT],
    { from: [-W * 0.3, D * 0.6, 0] }
  )
  k.box(
    "Front leg",
    "body",
    [x1, x1 + leg],
    [y1, y1 + leg],
    [0, seatZ - seatT],
    { from: [W * 0.3, D * 0.6, 0] }
  )
  k.box(
    "Stretcher",
    "body",
    [x0 + leg, x1],
    [y1 + leg * 0.3, y1 + leg * 0.7],
    [rz, rz + 2.5],
    { from: [0, D * 0.8, 0] }
  )

  k.step(
    hasBack ? "Build the back frame" : "Join the rear legs",
    hasBack
      ? "Fit the backrest rails between the rear legs, then the lower stretcher."
      : "Push the rear stretcher onto its dowels between the two rear legs.",
    "hands"
  )
  const rearTop = hasBack ? H : seatZ - seatT
  k.box("Rear leg", "body", [x0, x0 + leg], [y0, y0 + leg], [0, rearTop], {
    from: [-W * 0.3, -D * 0.6, 0],
  })
  k.box("Rear leg", "body", [x1, x1 + leg], [y0, y0 + leg], [0, rearTop], {
    from: [W * 0.3, -D * 0.6, 0],
  })
  k.box(
    "Stretcher",
    "body",
    [x0 + leg, x1],
    [y0 + leg * 0.3, y0 + leg * 0.7],
    [rz, rz + 2.5],
    { from: [0, -D * 0.8, 0] }
  )
  if (hasBack) {
    const back = H - seatZ
    for (const z of spread(back > 30 ? 3 : 2, seatZ + back * 0.35, H - 4))
      k.box(
        "Back rail",
        "body",
        [x0 + leg, x1],
        [y0, y0 + leg * 0.8],
        [z, z + 4],
        {
          from: [0, -D * 0.7, 6],
          gap: 0.25,
        }
      )
  }

  k.step(
    "Connect the frames",
    "Join front and back with the side rails and tighten every bolt with the hex key.",
    "hex key"
  )
  k.box(
    "Side rail",
    "body",
    [x0 + leg * 0.3, x0 + leg * 0.7],
    [y0 + leg, y1],
    [seatZ - seatT - 6, seatZ - seatT],
    { from: [-W * 0.6, 0, 0] }
  )
  k.box(
    "Side rail",
    "body",
    [x1 + leg * 0.3, x1 + leg * 0.7],
    [y0 + leg, y1],
    [seatZ - seatT - 6, seatZ - seatT],
    { from: [W * 0.6, 0, 0] }
  )
  k.box(
    "Stretcher",
    "body",
    [x0 + leg * 0.3, x0 + leg * 0.7],
    [y0 + leg, y1],
    [rz + 4, rz + 6.5],
    { from: [-W * 0.6, 0, 0] }
  )
  k.box(
    "Stretcher",
    "body",
    [x1 + leg * 0.3, x1 + leg * 0.7],
    [y0 + leg, y1],
    [rz + 4, rz + 6.5],
    { from: [W * 0.6, 0, 0] }
  )
  for (const [x, dir] of [
    [x0, -1],
    [x1 + leg, 1],
  ] as const)
    for (const y of [y0 + leg / 2, y1 + leg / 2])
      k.rod(
        "Allen bolt",
        "metal",
        "x",
        [x + dir * 0.4, y, seatZ - seatT - 3],
        1.3,
        0.8,
        {
          from: [dir * 8, 0, 0],
          hardware: true,
        },
        10
      )

  k.step(
    "Screw on the seat",
    "Lay the seat on the frame and drive four screws up through the corner blocks.",
    "screwdriver"
  )
  k.box(
    "Seat",
    "body",
    [-W / 2, W / 2],
    [-D / 2 + (hasBack ? leg + 1 : 0), D / 2],
    [seatZ - seatT, seatZ],
    {
      from: [0, 0, H * 0.35],
      tilt: { axis: "x", angle: 12 },
    }
  )
  if (cushion)
    k.box(
      "Seat pad",
      "fabric",
      [-W / 2 + 1.5, W / 2 - 1.5],
      [-D / 2 + (hasBack ? leg + 2 : 1.5), D / 2 - 1.5],
      [seatZ, seatZ + 3.5],
      {
        from: [0, 0, H * 0.3],
      }
    )
  if (arms && hasBack) {
    k.step(
      "Fit the armrests",
      "Bolt an armrest between the front and rear leg on each side.",
      "hex key"
    )
    const az = Math.min(seatZ + 22, H - 6)
    for (const [x, dir] of [
      [x0, -1],
      [x1, 1],
    ] as const) {
      k.box(
        "Arm post",
        "body",
        [x, x + leg],
        [y1 - 1, y1 + leg - 1],
        [seatZ + (cushion ? 3.5 : 0), az],
        { from: [dir * 16, 0, 0], gap: 0.15 }
      )
      k.box(
        "Armrest",
        "body",
        [x - 0.5, x + leg + 0.5],
        [y0 + leg, y1 + leg],
        [az, az + 2.5],
        { from: [dir * 16, 0, 6] }
      )
    }
  }
}

function swivelRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const r = Math.min(W, D) / 2 - 2
  const seatZ = clamp(H * 0.42, 40, 52)
  k.step(
    "Click in the castors",
    "Push a castor into each arm of the star base until it clicks.",
    "hands"
  )
  k.rod("Hub", "metal", "z", [0, 0, 8], 7, 5, { from: [0, 0, 20] }, 18)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 360 + 90
    const rad = (a * Math.PI) / 180
    const mid = (r + 3.9) / 2
    const c: Point3 = [Math.cos(rad) * mid, Math.sin(rad) * mid, 7]
    k.block("Base arm", "metal", c, [r - 3.9, 4.5, 3], {
      rot: { axis: "z", angle: a },
      from: [c[0] * 0.8, c[1] * 0.8, 12],
      gap: 0.12,
      duration: 0.9,
    })
  }
  k.pause(0.2)
  for (let i = 0; i < 5; i++) {
    const rad = (((i / 5) * 360 + 90) * Math.PI) / 180
    k.rod(
      "Castor",
      "metal",
      "z",
      [Math.cos(rad) * (r - 2), Math.sin(rad) * (r - 2), 2.7],
      5,
      5.4,
      {
        from: [0, 0, -10],
        hardware: true,
        gap: 0.14,
      },
      12
    )
  }
  k.step(
    "Drop in the gas lift",
    "Push the gas cylinder into the hub. Sitting on the chair seats it.",
    "hands"
  )
  k.rod(
    "Gas lift",
    "metal",
    "z",
    [0, 0, (10.5 + seatZ - 8) / 2],
    3.4,
    seatZ - 8 - 10.5,
    { from: [0, 0, 30] },
    16
  )
  k.step(
    "Fit the seat",
    "Bolt the tilt mechanism under the seat and lower it onto the gas lift.",
    "hex key"
  )
  k.box("Tilt mechanism", "metal", [-8, 8], [-9, 9], [seatZ - 8, seatZ - 4], {
    from: [0, 0, 18],
  })
  k.box(
    "Seat",
    "fabric",
    [-W / 2 + 4, W / 2 - 4],
    [-D / 2 + 4, D / 2 - 2],
    [seatZ - 4, seatZ + 4],
    {
      from: [0, 0, 26],
      tilt: { axis: "x", angle: 10 },
    }
  )
  for (const x of [-5, 5])
    for (const y of [-6, 6])
      k.rod(
        "Allen bolt",
        "metal",
        "z",
        [x, y, seatZ - 8.4],
        1.4,
        0.8,
        { from: [0, 0, -6], hardware: true },
        10
      )
  k.step(
    "Attach the backrest",
    "Slide the back post into the mechanism and tighten the knob.",
    "hex key"
  )
  const backZ0 = seatZ + 8
  k.box(
    "Back post",
    "metal",
    [-2.5, 2.5],
    [-D / 2 + 1, -D / 2 + 3.5],
    [seatZ - 6, backZ0 - 1],
    { from: [0, -20, 0] }
  )
  k.block(
    "Backrest",
    "fabric",
    [0, -D / 2 + 5.4, (backZ0 + H) / 2],
    [W - 12, 5, H - backZ0],
    {
      rot: { axis: "x", angle: 8 },
      from: [0, -24, 10],
    }
  )
  if (W >= 60) {
    k.step(
      "Bolt on the armrests",
      "Fix each armrest under the seat with two bolts.",
      "hex key"
    )
    for (const dir of [-1, 1]) {
      const x = dir * (W / 2 - 2.5)
      k.box(
        "Armrest",
        "metal",
        [x - 1.2, x + 1.2],
        [-4, 4],
        [seatZ - 2, seatZ + 18],
        { from: [dir * 16, 0, 0] }
      )
      k.box(
        "Arm pad",
        "fabric",
        [x - 3, x + 3],
        [-D / 4, D / 4],
        [seatZ + 18, seatZ + 21],
        { from: [dir * 16, 0, 6] }
      )
    }
  }
}

function sofaRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const ottoman = p.category === "ottoman"
  const chaise =
    !ottoman && D > 115 && /chaise|corner|sectional|crnr|chs\b/.test(titleOf(p))
  const bodyD = chaise ? clamp(D * 0.6, 85, 100) : D
  const chaiseW = chaise ? clamp(W * 0.3, 60, 100) : 0
  const yFront = -D / 2 + bodyD
  const arm = ottoman ? 0 : clamp(W * 0.1, 8, 20)
  const legH = clamp(H * 0.12, 4, 14)
  const baseH = clamp(H * 0.22, 12, 26)
  const backD = ottoman ? 0 : clamp(D * 0.2, 12, 22)
  const x0 = -W / 2 + arm
  const x1 = W / 2 - arm
  const zBase = legH + baseH
  const seats = ottoman ? 1 : clamp(Math.round((x1 - x0) / 62), 1, 4)
  const seatH = clamp(H * 0.16, 8, 16)

  k.step(
    ottoman ? "Screw on the legs" : "Screw the legs onto the seat frame",
    "Turn the frame on its side and screw a leg into each corner plate.",
    "hands"
  )
  k.box(
    "Seat frame",
    "fabric",
    [x0, x1],
    [-D / 2 + backD, yFront],
    [legH, zBase],
    {
      from: [0, 0, H * 0.45],
    }
  )
  if (chaise)
    k.box(
      "Chaise frame",
      "fabric",
      [x0, x0 + chaiseW],
      [yFront, D / 2],
      [legH, zBase],
      { from: [0, D * 0.5, 0] }
    )
  const legs: [number, number][] = []
  for (const x of W > 200 ? [x0 + 4, 0, x1 - 4] : [x0 + 4, x1 - 4])
    for (const y of [-D / 2 + backD + 4, yFront - 4]) legs.push([x, y])
  if (chaise) legs.push([x0 + 4, D / 2 - 4], [x0 + chaiseW - 4, D / 2 - 4])
  for (const [x, y] of legs)
    k.rod(
      "Leg",
      "wood",
      "z",
      [x, y, legH / 2],
      3.4,
      legH,
      {
        from: [0, 0, -legH * 2.5],
        gap: 0.12,
        duration: 0.8,
      },
      14,
      0.8
    )

  if (!ottoman) {
    k.step(
      "Attach the backrest",
      "Hook the backrest onto the frame and tighten the bolts at the back.",
      "hex key"
    )
    k.box("Backrest", "fabric", [x0, x1], [-D / 2, -D / 2 + backD], [legH, H], {
      from: [0, -D * 0.8, 0],
      tilt: { axis: "x", angle: -18 },
    })
    for (const x of spread(seats + 1, x0 + 8, x1 - 8))
      k.rod(
        "Allen bolt",
        "metal",
        "y",
        [x, -D / 2 - 0.4, legH + baseH / 2],
        1.4,
        0.8,
        {
          from: [0, -8, 0],
          hardware: true,
        },
        10
      )
    k.step(
      "Fit the armrests",
      "Slide each armrest onto its fittings and lock it with the bolts.",
      "hex key"
    )
    const armH = clamp(H * 0.72, zBase + 10, H)
    k.box(
      "Armrest",
      "fabric",
      [-W / 2, x0],
      [-D / 2, D / 2],
      [legH - 2, armH],
      {
        from: [-W * 0.45, 0, 0],
      }
    )
    k.box(
      "Armrest",
      "fabric",
      [x1, W / 2],
      [-D / 2, yFront],
      [legH - 2, armH],
      {
        from: [W * 0.45, 0, 0],
      }
    )
  }

  k.step(
    seats === 1 ? "Add the seat cushion" : "Add the seat cushions",
    "Unzip the cushions from their vacuum bags, let them recover and lay them in place.",
    "hands"
  )
  const xs = chaise
    ? [
        x0 + 0.5,
        x0 + chaiseW,
        ...spread(seats, x0 + chaiseW, x1 - 0.5).slice(1),
      ]
    : spread(seats + 1, x0 + 0.5, x1 - 0.5)
  for (let i = 0; i < xs.length - 1; i++)
    k.box(
      "Seat cushion",
      "fabric",
      [xs[i]! + 0.3, xs[i + 1]! - 0.3],
      [
        -D / 2 + backD + 0.5,
        i === 0 && chaise && xs[1]! <= x0 + chaiseW + 1
          ? D / 2 - 0.5
          : yFront - 0.5,
      ],
      [zBase, zBase + seatH],
      {
        from: [0, 0, H * 0.4],
        tilt: { axis: "y", angle: i % 2 ? 10 : -10 },
      }
    )

  if (!ottoman) {
    k.step(
      "Add the back cushions",
      "Stand the back cushions against the backrest.",
      "hands"
    )
    for (let i = 0; i < xs.length - 1; i++)
      k.block(
        "Back cushion",
        "fabric",
        [
          (xs[i]! + xs[i + 1]!) / 2,
          -D / 2 +
            backD +
            6 * TILT_COS +
            TILT_SIN * ((H - 2 - zBase - seatH) / 2) +
            0.2,
          (zBase + seatH + H - 2) / 2 + 1,
        ],
        [xs[i + 1]! - xs[i]! - 1, 12, H - 2 - zBase - seatH],
        { rot: { axis: "x", angle: 9 }, from: [0, D * 0.6, 6] }
      )
  }
}

function bedRecipe(k: Builder, p: Product, [W, L, H]: Point3) {
  const text = titleOf(p)
  const crib = p.category === "crib"
  const loft = /loft/.test(text)
  const bunk = /bunk/.test(text) || loft
  const daybed = /daybed/.test(text)
  const soft = /upholster/.test(text) || p.materials[0] === "fabric"
  const panel: Finish = soft ? "fabric" : "body"
  const t = crib ? 3 : soft ? 6 : 3.5
  const railT = soft ? 5 : 3
  const head = H
  const foot = bunk || daybed ? H : clamp(H * 0.7, Math.min(H, 30), H)
  const y0 = -L / 2
  const y1 = L / 2
  const drawers =
    numberIn(text, /(\d+) drawers?/) ??
    (/storage|drawer/.test(text) && !bunk ? 2 : 0)
  const levels = loft
    ? [H * 0.62]
    : bunk
      ? [18, H * 0.62]
      : crib
        ? [H * 0.35]
        : drawers
          ? [clamp(H * 0.68, 28, 36)]
          : [clamp(H * 0.3, 14, 28)]

  k.step(
    "Stand up the headboard and footboard",
    "Two people hold the ends upright, facing each other.",
    "hands"
  )
  const end = (y: number, h: number, dir: number, name: string) => {
    if (crib) {
      k.box(
        "Post",
        "body",
        [-W / 2, -W / 2 + 4],
        [y - t / 2, y + t / 2],
        [0, h],
        { from: [0, dir * 40, 0], gap: 0.15 }
      )
      k.box(
        "Post",
        "body",
        [W / 2 - 4, W / 2],
        [y - t / 2, y + t / 2],
        [0, h],
        { from: [0, dir * 40, 0], gap: 0.15 }
      )
      k.box(
        "End panel",
        "body",
        [-W / 2 + 4, W / 2 - 4],
        [y - 1, y + 1],
        [levels[0]! - 4, h - 4],
        { from: [0, dir * 40, 0] }
      )
      return
    }
    if (bunk) {
      for (const x of [-W / 2, W / 2 - 4])
        k.box("Post", "body", [x, x + 4], [y - t / 2, y + t / 2], [0, h], {
          from: [0, dir * 40, 0],
          gap: 0.15,
        })
      for (const z of levels)
        k.box(
          name,
          "body",
          [-W / 2 + 4, W / 2 - 4],
          [y - 1.2, y + 1.2],
          [z - 12, z + 14],
          {
            from: [0, dir * 40, 0],
          }
        )
      return
    }
    k.box(name, panel, [-W / 2, W / 2], [y - t / 2, y + t / 2], [0, h], {
      from: [0, dir * L * 0.4, 0],
      tilt: { axis: "x", angle: dir * 16 },
    })
  }
  end(y0 + t / 2, head, -1, "Headboard")
  end(y1 - t / 2, foot, 1, "Footboard")
  if (daybed)
    k.box("Back panel", panel, [-W / 2, -W / 2 + t], [y0 + t, y1 - t], [0, H], {
      from: [-40, 0, 0],
      tilt: { axis: "y", angle: -14 },
    })

  k.step(
    crib ? "Fit the barred sides" : "Bolt on the side rails",
    crib
      ? "Slide the barred sides between the posts and tighten the bolts."
      : "Fix each rail between the ends with the long bolts, then screw the slat supports along the inside.",
    "hex key"
  )
  if (crib)
    for (const dir of [-1, 1]) {
      const x = dir * (W / 2 - 2)
      k.box(
        "Side rail",
        "body",
        [x - 1.5, x + 1.5],
        [y0 + t, y1 - t],
        [H - 8, H - 4],
        { from: [dir * 40, 0, 0] }
      )
      k.box(
        "Side rail",
        "body",
        [x - 1.5, x + 1.5],
        [y0 + t, y1 - t],
        [levels[0]! - 6, levels[0]! - 2],
        { from: [dir * 40, 0, 0] }
      )
      for (const y of spread(
        Math.round((L - 2 * t) / 8),
        y0 + t + 4,
        y1 - t - 4
      ))
        k.box(
          "Bar",
          "body",
          [x - 1, x + 1],
          [y - 1, y + 1],
          [levels[0]! - 2, H - 8],
          {
            from: [dir * 40, 0, 0],
            gap: 0.03,
            duration: 0.9,
          }
        )
    }

  for (const z of levels) {
    for (const dir of crib ? [] : [-1, 1]) {
      const x = dir * (W / 2 - railT / 2 - (daybed && dir < 0 ? t : 0))
      k.box(
        "Side rail",
        panel,
        [x - railT / 2, x + railT / 2],
        [y0 + t, y1 - t],
        [z - 14, z],
        {
          from: [dir * W * 0.7, 0, 0],
        }
      )
      k.box(
        "Slat support",
        "wood",
        dir < 0
          ? [x + railT / 2, x + railT / 2 + 2]
          : [x - railT / 2 - 2, x - railT / 2],
        [y0 + t + 2, y1 - t - 2],
        [z - 4, z - 2],
        {
          from: [dir * 12, 0, 0],
          hardware: true,
          gap: 0.2,
        }
      )
    }
    for (const [y, dir] of [
      [y0 - 0.4, -1],
      [y1 + 0.4, 1],
    ] as const)
      for (const x of [-W / 2 + railT / 2, W / 2 - railT / 2])
        k.rod(
          "Allen bolt",
          "metal",
          "y",
          [x, y, z - 7],
          1.4,
          0.8,
          {
            from: [0, dir * 8, 0],
            hardware: true,
          },
          10
        )
  }

  if (W >= 120 && !crib) {
    k.step(
      "Fit the centre beam",
      "Hang the centre beam between the ends and screw the support leg down to the floor.",
      "screwdriver"
    )
    for (const z of levels) {
      k.box("Centre beam", "metal", [-2, 2], [y0 + t, y1 - t], [z - 8, z - 2], {
        from: [0, 0, 24],
      })
      if (!drawers)
        k.rod(
          "Support leg",
          "metal",
          "z",
          [0, 0, (z - 8) / 2],
          3,
          z - 8,
          { from: [0, 0, -14], hardware: true },
          12
        )
    }
  }

  k.step(
    crib ? "Set the mattress base" : "Roll out the slats",
    crib
      ? "Choose the base height and screw the base onto the side fittings."
      : "Unroll the slatted base from the head end and clip the straps over the supports.",
    "hands"
  )
  for (const z of levels) {
    if (crib) {
      k.box(
        "Mattress base",
        "wood",
        [-W / 2 + 4, W / 2 - 4],
        [y0 + t, y1 - t],
        [z - 2, z],
        { from: [0, 0, 40] }
      )
      continue
    }
    const count = clamp(Math.round((L - 2 * t) / 11), 8, 20)
    const ys = spread(count, y0 + t + 4.5, y1 - t - 4.5)
    for (const y of ys)
      k.box(
        "Slat",
        "wood",
        [-W / 2 + railT + 0.5 + (daybed ? t : 0), W / 2 - railT - 0.5],
        [y - 3.2, y + 3.2],
        [z - 2, z - 0.6],
        {
          from: [0, 0, 24],
          tilt: { axis: "x", angle: -18 },
          gap: 0.07,
          duration: 0.7,
        }
      )
  }

  if (bunk) {
    k.step(
      "Add the guard rail and ladder",
      "Bolt the guard rail around the top bunk and hook the ladder over the side rail.",
      "hex key"
    )
    const z = levels[levels.length - 1]!
    k.box(
      "Guard rail",
      "body",
      [-W / 2 - 3, -W / 2],
      [y0 + t, y1 - t],
      [z + 6, z + 22],
      { from: [-30, 0, 0] }
    )
    k.box(
      "Guard rail",
      "body",
      [W / 2, W / 2 + 3],
      [y0 + t, y1 - L * 0.35],
      [z + 6, z + 22],
      { from: [30, 0, 0] }
    )
    for (const y of [y1 - L * 0.3, y1 - L * 0.3 + 34])
      k.box(
        "Ladder rail",
        "body",
        [W / 2 + 4, W / 2 + 7],
        [y, y + 3],
        [0, z + 22],
        { from: [30, 0, 0], gap: 0.2 }
      )
    for (const lz of spread(Math.floor(z / 28), 22, z - 6))
      k.box(
        "Ladder rung",
        "body",
        [W / 2 + 4, W / 2 + 7],
        [y1 - L * 0.3 + 3, y1 - L * 0.3 + 34],
        [lz - 1.5, lz + 1.5],
        {
          from: [24, 0, 0],
          gap: 0.12,
          duration: 0.7,
        }
      )
  }

  if (drawers && !crib) {
    k.step(
      drawers === 1 ? "Slide in the drawer" : `Slide in the ${drawers} drawers`,
      "Put the castors under each drawer and roll it in under the bed.",
      "screwdriver"
    )
    const z = levels[0]! - 15
    const ys = spread(drawers + 1, y0 + t + 1, y1 - t - 1)
    for (let i = 0; i < drawers; i++) {
      const pull = W * 0.6
      k.box(
        "Drawer",
        "body",
        [-W / 2 + 6, W / 2 - 5],
        [ys[i]! + 0.5, ys[i + 1]! - 0.5],
        [2, z - 1],
        {
          from: [pull, 0, 0],
          gap: 0.1,
        }
      )
      k.box(
        "Drawer front",
        "front",
        [W / 2 - 5, W / 2 - 3],
        [ys[i]! + 0.3, ys[i + 1]! - 0.3],
        [1.5, z - 0.5],
        {
          from: [pull, 0, 0],
          gap: 0.35,
        }
      )
    }
  }
}

function armLampRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const clampOn = /clamp/.test(blurbOf(p))
  const baseR = clamp(Math.max(W, D) * 0.3, 5, 11)
  const rise = H * 0.4
  const run = D * 0.28
  const seg = Math.hypot(rise, run)
  const lean = (Math.atan2(run, rise) * 180) / Math.PI
  const y0 = -D / 2 + baseR
  const p1: [number, number] = [y0 + run, 3.6 + rise]
  const p2: [number, number] = [p1[0] + run, p1[1] + rise]
  k.step(
    clampOn ? "Clamp the base to the desk edge" : "Weight the base",
    clampOn
      ? "Open the clamp, hook it over the edge and tighten the screw."
      : "Set the base down and push the arm's pivot pin into it.",
    "hands"
  )
  k.rod(
    "Base",
    "metal",
    "z",
    [0, -D / 2 + baseR, 1.2],
    baseR * 2,
    2.4,
    { from: [0, 0, 12] },
    28,
    0.9
  )
  k.step(
    "Unfold the arm",
    "Pull the pin, swing the lower arm up and tighten the joint knob. Then unfold the upper arm.",
    "hands"
  )
  k.block(
    "Lower arm",
    "metal",
    [0, y0 + run / 2, 3.6 + rise / 2],
    [1.6, 1.6, seg],
    {
      rot: { axis: "x", angle: -lean },
      from: [0, 0, 10],
      tilt: { axis: "x", angle: 40 },
    }
  )
  k.rod(
    "Joint knob",
    "metal",
    "x",
    [1.4, p1[0], p1[1]],
    2.4,
    1.2,
    {
      from: [8, 0, 0],
      hardware: true,
    },
    12
  )
  k.block(
    "Upper arm",
    "metal",
    [0, p1[0] + run / 2, p1[1] + rise / 2],
    [1.6, 1.6, seg],
    {
      rot: { axis: "x", angle: -lean },
      from: [0, 0, 10],
      tilt: { axis: "x", angle: -40 },
    }
  )
  k.step(
    "Fit the bulb and shade",
    "Screw in the bulb and turn the shade to face the desk.",
    "hands"
  )
  const sh = clamp(H * 0.16, 6, 14)
  const sy = p2[0] + sh * 0.5
  const sz = p2[1] + sh * 0.55
  k.cover([
    k.rod(
      "LED bulb",
      "bulb",
      "z",
      [0, sy, sz - 1],
      Math.min(4, sh * 0.5),
      sh * 0.5,
      { from: [0, 0, 8] },
      12,
      0.6
    ),
  ])
  k.rod(
    "Shade",
    "shade",
    "z",
    [0, sy, sz],
    sh * 1.5,
    sh,
    { from: [0, 0, 14] },
    24,
    0.55
  )
}

function lampRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const wall = p.category === "lamp-wall"
  const ceiling = p.category === "lamp-ceiling"
  const title = titleOf(p)
  const heads = wall
    ? 1
    : clamp(
        countIn(title, "(?:lamps|lights|spotlights|spots|arms|armed|shades)") ??
          1,
        1,
        6
      )
  const uplighter = /uplight/.test(title)
  const shadeD =
    heads > 1
      ? Math.min(
          clamp(Math.min(W, D) * 0.3, 6, 16),
          Math.min(W, D) * 0.38 * 2 * Math.sin(Math.PI / heads) * 0.55
        )
      : wall
        ? Math.max(6, Math.min(clamp(Math.min(W, D) * 0.95, 8, 60), D - 4))
        : clamp(Math.min(W, D) * 0.95, 8, 60)
  const shadeH =
    heads > 1
      ? Math.min(clamp(shadeD * 0.9, 5, 14), Math.max(3, H - 4.5))
      : wall || ceiling
        ? clamp(H * (wall ? 0.6 : 0.3), 6, 40)
        : Math.min(clamp(H * 0.3, 4, 40), Math.max(3, H - 6))
  const linear = heads > 1 && W > 1.8 * D
  if (wall || ceiling) {
    k.step(
      wall ? "Fix the wall plate" : "Fit the ceiling canopy",
      "Switch off the mains, connect the wires to the terminal block and screw the plate in place.",
      "screwdriver"
    )
    if (wall) {
      k.block(
        "Wall plate",
        "metal",
        [0, -D / 2 + 0.8, H / 2],
        [Math.min(12, W * 0.5), 1.6, Math.min(12, H * 0.6)],
        { from: [0, -14, 0] }
      )
      for (const z of [H / 2 - 3, H / 2 + 3])
        k.rod(
          "Screw",
          "metal",
          "y",
          [0, -D / 2 + 1.9, z],
          1,
          0.6,
          { from: [0, 8, 0], hardware: true },
          10
        )
      k.step(
        "Attach the arm",
        "Push the arm into the wall plate and tighten the grub screw.",
        "hex key"
      )
      k.box(
        "Arm",
        "metal",
        [-1, 1],
        [-D / 2 + 1.6, D / 2 - shadeD],
        [H / 2 - 1, H / 2 + 1],
        { from: [0, 14, 0] }
      )
    } else {
      k.rod(
        "Canopy",
        "metal",
        "z",
        [0, 0, H - 2],
        12,
        4,
        { from: [0, 0, 12] },
        24,
        0.8
      )
      const cordEnd = linear ? H - 4.8 : shadeH + (heads > 1 ? 2.4 : 0)
      if (H - 4 - cordEnd > 0.5) {
        k.step(
          "Hang the cord",
          "Thread the cord through the canopy and set the drop height.",
          "hands"
        )
        k.rod(
          "Cord",
          "metal",
          "z",
          [0, 0, (H - 4 + cordEnd) / 2],
          0.6,
          H - 4 - cordEnd,
          { from: [0, 0, 20] },
          8
        )
      }
    }
  } else {
    const stem = Math.max(2, H - shadeH - 3)
    const pieces = H > 100 ? 3 : 1
    k.step(
      "Weight the base",
      "Set the base on a flat floor and feed the cord through the centre.",
      "hands"
    )
    k.rod(
      "Base",
      "metal",
      "z",
      [0, 0, 1.5],
      clamp(Math.min(W, D) * 0.75, 10, 32),
      3,
      { from: [0, 0, 14] },
      32,
      0.92
    )
    k.step(
      pieces > 1 ? "Screw the stem together" : "Screw in the stem",
      pieces > 1
        ? "Thread the cord through each tube and screw the sections together."
        : "Screw the stem into the base.",
      "hands"
    )
    const seg = stem / pieces
    for (let i = 0; i < pieces; i++)
      k.rod(
        "Stem section",
        "metal",
        "z",
        [0, 0, 3 + seg * i + seg / 2],
        2,
        seg,
        {
          from: [0, 0, 18 + i * 6],
          tilt: { axis: "x", angle: 12 },
        },
        12
      )
  }
  const shadeZ = wall ? H / 2 : ceiling ? shadeH / 2 : H - shadeH / 2
  const shadeY = wall ? D / 2 - shadeD / 2 : 0
  k.step(
    "Fit the bulb",
    "Screw an E26/E27 LED bulb into the lamp holder.",
    "hands"
  )
  const holderH = Math.min(4, shadeH * 0.3)
  const bulbH = Math.min(7, shadeH * 0.55)
  const hang = ceiling || wall
  const mount = ceiling ? shadeH : wall ? shadeZ + shadeH / 2 - 0.5 : H - shadeH
  const dir = hang ? -1 : 1
  const fittings = [
    k.rod(
      "Lamp holder",
      "metal",
      "z",
      [0, shadeY, mount + (dir * holderH) / 2],
      3,
      holderH,
      { from: [0, 0, 8], hardware: true },
      12
    ),
    k.rod(
      "LED bulb",
      "bulb",
      "z",
      [0, shadeY, mount + dir * (holderH + bulbH / 2)],
      Math.min(5.5, shadeD * 0.5),
      bulbH,
      { from: [0, 0, 10] },
      16,
      hang ? 1 / 0.55 : 0.55
    ),
  ]
  k.step(
    heads > 1 ? `Fit the ${heads} shades` : "Fit the shade",
    heads > 1
      ? "Swing each arm out from the hub and push a shade onto every lamp holder."
      : "Lower the shade over the bulb and tighten the shade ring.",
    "hands"
  )
  k.cover(fittings)
  if (heads > 1) {
    const reach = clamp(Math.min(W, D) * 0.38, 8, 40)
    const hubR = 3
    const hubZ = ceiling
      ? linear
        ? H - 5.5
        : Math.min(shadeH + 1.2, H - 5.3)
      : wall
        ? shadeZ
        : H - shadeH + 1.2
    if (!linear)
      k.rod(
        "Hub",
        "metal",
        "z",
        [0, shadeY, hubZ],
        hubR * 2,
        2.4,
        { from: [0, 0, 10] },
        16
      )
    const headH = linear && ceiling ? Math.min(shadeH, hubZ - 1.6) : shadeH
    const headZ = linear && ceiling ? hubZ - 0.8 - headH / 2 : shadeZ
    if (linear)
      k.box(
        "Rail",
        "metal",
        [-W / 2 + shadeD / 2, W / 2 - shadeD / 2],
        [shadeY - 0.7, shadeY + 0.7],
        [hubZ - 0.7, hubZ + 0.7],
        { from: [0, 0, 6] }
      )
    const slots = spread(
      heads,
      -W / 2 + shadeD / 2 + 0.5,
      W / 2 - shadeD / 2 - 0.5
    )
    for (let i = 0; i < heads; i++) {
      const a = (i / heads) * Math.PI * 2 + Math.PI / 6
      const hx = linear ? slots[i]! : Math.cos(a) * reach
      const hy = linear ? shadeY : shadeY + Math.sin(a) * reach
      const armLen = reach - shadeD / 2 - 0.6 - hubR - 0.2
      const mid = hubR + 0.2 + armLen / 2
      if (!linear)
        k.block(
          "Arm",
          "metal",
          [Math.cos(a) * mid, shadeY + Math.sin(a) * mid, hubZ],
          [armLen, 1.2, 1.2],
          {
            rot: { axis: "z", angle: (a * 180) / Math.PI },
            from: [0, 0, 0],
            gap: 0.1,
            duration: 0.8,
          }
        )
      k.rod(
        "Shade",
        "shade",
        "z",
        [hx, hy, headZ],
        shadeD,
        headH,
        {
          from: [0, 0, ceiling ? -16 : 16],
          gap: 0.22,
        },
        20,
        ceiling || wall ? 1 / 0.7 : 0.7
      )
    }
  } else
    k.rod(
      "Shade",
      "shade",
      "z",
      [0, shadeY, shadeZ],
      shadeD,
      shadeH,
      {
        from: [0, 0, 26],
        tilt: { axis: "y", angle: 14 },
      },
      32,
      uplighter ? 1 / 0.68 : ceiling ? 1 : 0.68
    )
}

function mirrorRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const f = clamp(Math.min(W, H) * 0.06, 1.5, 4)
  const depth = clamp(D, 1.5, 4)
  const z0 = 0
  k.step(
    "Join the frame",
    "Press the corner joints of the frame together on a soft surface.",
    "hands"
  )
  k.box("Frame", "body", [-W / 2, W / 2], [-depth / 2, depth / 2], [H - f, H], {
    from: [0, 0, 20],
  })
  k.box(
    "Frame",
    "body",
    [-W / 2, W / 2],
    [-depth / 2, depth / 2],
    [z0, z0 + f],
    { from: [0, 0, -20] }
  )
  k.box(
    "Frame",
    "body",
    [-W / 2, -W / 2 + f],
    [-depth / 2, depth / 2],
    [z0 + f, H - f],
    { from: [-20, 0, 0] }
  )
  k.box(
    "Frame",
    "body",
    [W / 2 - f, W / 2],
    [-depth / 2, depth / 2],
    [z0 + f, H - f],
    { from: [20, 0, 0] }
  )
  k.step(
    "Set the glass",
    "Lay the mirror glass into the rebate, safety film to the back.",
    "hands"
  )
  k.box(
    "Mirror glass",
    "glass",
    [-W / 2 + f, W / 2 - f],
    [-0.3, 0.3],
    [z0 + f, H - f],
    {
      from: [0, 30, 0],
      tilt: { axis: "x", angle: 20 },
    }
  )
  k.step(
    "Close the back and add the hangers",
    "Clip the backing board in and screw both hangers to the frame.",
    "screwdriver"
  )
  k.box(
    "Backing board",
    "body",
    [-W / 2 + f * 0.5, W / 2 - f * 0.5],
    [-depth / 2 - 0.3, -depth / 2],
    [z0 + f * 0.5, H - f * 0.5],
    {
      from: [0, -25, 0],
    }
  )
  for (const x of [-W / 4, W / 4])
    k.block("Hanger", "metal", [x, -depth / 2 - 0.6, H - f * 2], [3, 0.6, 2], {
      from: [0, -8, 0],
      hardware: true,
    })
}

function rackRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const r = Math.min(W, D) / 2
  k.step("Assemble the base", "Screw the feet into the base hub.", "hex key")
  for (let i = 0; i < 4; i++) {
    const a = i * 90 + 45
    const rad = (a * Math.PI) / 180
    k.block(
      "Foot",
      "body",
      [Math.cos(rad) * (r * 0.45 + 1), Math.sin(rad) * (r * 0.45 + 1), 1.5],
      [r * 0.9 - 2, 4, 3],
      {
        rot: { axis: "z", angle: a },
        from: [Math.cos(rad) * 18, Math.sin(rad) * 18, 0],
        gap: 0.18,
      }
    )
  }
  k.step(
    "Raise the pole",
    "Screw the pole sections together and into the base.",
    "hands"
  )
  const seg = (H - 3) / 2
  for (let i = 0; i < 2; i++)
    k.rod(
      "Pole section",
      "body",
      "z",
      [0, 0, 3 + seg * i + seg / 2],
      3.5,
      seg,
      { from: [0, 0, 30 + i * 10] },
      14
    )
  k.step(
    "Screw in the hooks",
    "Turn each hook into the top of the pole.",
    "hands"
  )
  for (let i = 0; i < 4; i++) {
    const a = i * 90
    const rad = (a * Math.PI) / 180
    k.block(
      "Hook",
      "metal",
      [Math.cos(rad) * 6.9, Math.sin(rad) * 6.9, H - 8 - (i % 2) * 6],
      [10, 1.4, 1.4],
      {
        rot: { axis: "z", angle: a },
        from: [Math.cos(rad) * 14, Math.sin(rad) * 14, 0],
        hardware: true,
        gap: 0.2,
      }
    )
  }
}

function cartRecipe(k: Builder, p: Product, [W, D, H]: Point3) {
  const text = `${p.name} ${p.type ?? ""}`.toLowerCase()
  const castors = /cart|trolley/.test(text)
  const lift = castors ? 6 : 0
  const post = 2.4
  const trays = clamp(Math.round(H / 28), 2, 5)
  const corners: [number, number][] = [
    [-W / 2, -D / 2],
    [W / 2 - post, -D / 2],
    [-W / 2, D / 2 - post],
    [W / 2 - post, D / 2 - post],
  ]
  k.step(
    "Stand the posts",
    "Push the four posts into the bottom tray.",
    "hands"
  )
  const zs = spread(trays, lift + 3, H - 3)
  k.box(
    "Tray",
    "body",
    [-W / 2 + post, W / 2 - post],
    [-D / 2 + 0.3, D / 2 - 0.3],
    [zs[0]! - 3, zs[0]!],
    { from: [0, 0, 20] }
  )
  for (const [x, y] of corners)
    k.box("Post", "metal", [x, x + post], [y, y + post], [lift, H], {
      from: [0, 0, 30],
      gap: 0.2,
    })
  k.step(
    "Clip in the trays",
    "Snap each tray onto the posts at its marked height.",
    "hands"
  )
  for (const z of zs.slice(1))
    k.box(
      "Tray",
      "body",
      [-W / 2 + post, W / 2 - post],
      [-D / 2 + 0.3, D / 2 - 0.3],
      [z - 3, z],
      { from: [0, 0, 30], tilt: { axis: "x", angle: 10 } }
    )
  if (castors) {
    k.step(
      "Press in the castors",
      "Push a castor into the foot of each post.",
      "hands"
    )
    for (const [x, y] of corners)
      k.rod(
        "Castor",
        "metal",
        "z",
        [x + post / 2, y + post / 2, lift / 2],
        4,
        lift,
        { from: [0, 0, -12], hardware: true, gap: 0.15 },
        12
      )
  }
}

const RECIPES: Partial<Record<Category, Recipe>> = {
  shelving: "case",
  media: "case",
  sideboard: "case",
  dresser: "case",
  nightstand: "case",
  wardrobe: "case",
  "shoe-storage": "case",
  "bath-storage": "case",
  "upper-cabinet": "case",
  counter: "case",
  vanity: "case",
  bench: "case",
  "coffee-table": "table",
  "side-table": "table",
  "dining-table": "table",
  desk: "table",
  bar: "table",
  "dining-chair": "chair",
  "bar-stool": "chair",
  "desk-chair": "swivel",
  sofa: "sofa",
  armchair: "sofa",
  ottoman: "sofa",
  lounger: "sofa",
  bed: "bed",
  crib: "bed",
  "lamp-floor": "lamp",
  "lamp-table": "lamp",
  "lamp-wall": "lamp",
  "lamp-ceiling": "lamp",
  mirror: "mirror",
  "coat-rack": "coatstand",
}

export function recipeOf(p: Product): Recipe | null {
  const c = p.category
  const text = titleOf(p)
  if (
    /cover for|lighting str|spare|leg for|cushion for|basket for|rack for|desk pad|bed pocket|seat pad for|candle|desk divider|desk top|table top|tabletop|frame for|insert|accessor|\bpad\b|\blegs?\b$/.test(
      text
    )
  )
    return null
  if (/lamp/.test(text) && !/with lamp|speaker/.test(text) && c !== "audio")
    return /work lamp|desk lamp|clamp spotlight/.test(text) ? "armlamp" : "lamp"
  if (c === "plant") return /stand/.test(text) ? "cart" : null
  if (c === "armchair" && /poäng|poang/.test(text)) return "poang"
  if (c === "armchair" && /outdoor|in\/outdoor|rocking|deck/.test(text))
    return "chair"
  if (c === "lounger") return "chair"
  if (c === "ottoman")
    return /pouf/.test(text) || /storage/.test(text) ? "pouf" : "sofa"
  if (c === "dining-chair" || c === "bar-stool") return chairStyle(p)
  if (c === "bench")
    return /storage|toy/.test(text)
      ? "case"
      : /backrest/.test(text)
        ? "chair"
        : "table"
  if (c === "dresser" && /dressing table/.test(text)) return "table"
  if (c === "bar") return /island/.test(text) ? "case" : "table"
  if (
    c === "shoe-storage" &&
    /rack|bench|stand/.test(text) &&
    !/cabinet/.test(text)
  )
    return "cart"
  const recipe = RECIPES[c]
  if (recipe !== "case") return recipe ?? null
  if (
    (/cart|trolley|ivar|omar|hyllis|shelving unit|rack|open storage|shelf unit/.test(
      text
    ) &&
      !/\bdoors?\b|drawer|cabinet|box|kallax/.test(text) &&
      (metallic(p) ||
        /ivar|omar|hyllis|cart|trolley|rack|elvarli|boaxel|jonaxel|mulig/.test(
          text
        ))) ||
    (/elvarli|boaxel|jonaxel|mulig|olivblad|\bbror\b/.test(text) &&
      !/sliding|\bdoors?\b|drawer/.test(text))
  )
    return "cart"
  return recipe
}

export function assemblyOf(
  product: Product,
  dims: { w: number; d: number; h: number }
): Assembly | null {
  const recipe = recipeOf(product)
  if (!recipe) return null
  const size: Point3 = [
    Math.max(8, dims.w),
    Math.max(product.category === "mirror" ? 2 : 8, dims.d),
    Math.max(8, dims.h),
  ]
  const k = new Builder()
  const build = {
    case: caseRecipe,
    table: tableRecipe,
    chair: chairRecipe,
    swivel: swivelRecipe,
    sofa: sofaRecipe,
    bed: bedRecipe,
    lamp: lampRecipe,
    mirror: mirrorRecipe,
    coatstand: rackRecipe,
    cart: cartRecipe,
    shell: shellChairRecipe,
    poang: poangRecipe,
    pouf: poufRecipe,
    armlamp: armLampRecipe,
  }[recipe]
  build(k, product, size)
  return k.build(product, recipe, size)
}

export const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2

const unit = (v: number) => Math.min(1, Math.max(0, v))

export interface Pose {
  visible: boolean
  alpha: number
  rotate: Mat3
  at: Point3
  moving: boolean
  start: Point3
}

export function poseOf(part: Part, step: number, time: number): Pose {
  const first = part.moves[0]!
  const hidden = {
    visible: false,
    alpha: 0,
    rotate: IDENTITY,
    at: part.center,
    moving: false,
    start: part.center,
  }
  if (first.step > step) return hidden
  if (first.step === step && time < first.delay) return hidden
  let alpha = 1
  if (
    part.hide &&
    (part.hide.step < step ||
      (part.hide.step === step && time > part.hide.at + 0.45))
  )
    return hidden
  if (part.hide && part.hide.step === step)
    alpha = 1 - unit((time - part.hide.at) / 0.45)
  let rotate: Mat3 = part.rot
    ? rotation(part.rot.axis, part.rot.angle)
    : IDENTITY
  let at = part.center
  let start = part.center
  let moving = false
  for (const move of part.moves) {
    const progress =
      move.step < step
        ? 1
        : move.step > step
          ? 0
          : unit((time - move.delay) / move.duration)
    if (move.step === step && progress > 0 && progress < 1) moving = true
    if (move === first && move.step === step) alpha *= unit(progress * 5)
    if (progress >= 1) continue
    const both = move.offset && move.swing
    const glide = 1 - easeInOut(both ? unit(progress / 0.55) : progress)
    const turn = 1 - easeInOut(both ? unit((progress - 0.35) / 0.65) : progress)
    if (move.swing) {
      const spin = rotation(move.swing.axis, move.swing.angle * turn)
      at = add(move.swing.pivot, apply(spin, sub(at, move.swing.pivot)))
      rotate = multiply(spin, rotate)
    }
    if (move.tilt)
      rotate = multiply(
        rotation(move.tilt.axis, move.tilt.angle * glide),
        rotate
      )
    if (move.offset) {
      at = add(at, scale(move.offset, glide))
      if (move.step === step) start = add(part.center, move.offset)
    }
  }
  return { visible: true, alpha, rotate, at, moving, start }
}

export function totalDuration(assembly: Assembly) {
  return assembly.steps.reduce((sum, s) => sum + s.duration, 0)
}
