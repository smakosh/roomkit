import fs from "node:fs"
import path from "node:path"

import { CATALOG, dimensionsCm } from "@/lib/catalog"
import { ORDER, ROLE, type WallRole } from "@/lib/layout"
import { roomLabel, styleLabel } from "@/lib/options"
import { ESSENTIALS, REQUIRES } from "@/lib/rules"
import {
  ROOM_TYPES,
  STYLES,
  type Category,
  type Placement,
  type Product,
} from "@/lib/types"

const DIR = path.join(process.cwd(), "lib", "furniture")
const MARK =
  "<!-- Everything below is generated from lib/catalog.ts and lib/layout.ts by `npm run guides`. Edit above this line. -->"

const PLACEMENT: Record<Placement, string> = {
  wall: "Stands on the floor with its back against a wall.",
  corner: "Stands on the floor, tucked into a corner.",
  center: "Stands in the open floor, away from the walls.",
  ceiling: "Hangs from the ceiling.",
  surface: "Sits on top of another piece.",
  wallMount: "Is mounted on the wall above or beside another piece.",
  front: "Stands in front of the piece it is used with.",
}

const SPOT: Partial<Record<Category, string>> = {
  sofa: "With a TV in the room, it floats in the open floor facing the screen, about 220 cm away, with its back to the room. Without a TV, it anchors the right back wall.",
  media:
    "With a TV and a sofa in the room, it is placed before the sofa, centred on the left back wall, so the sofa can face it.",
  "lamp-floor":
    "Beside the end of the sofa when the sofa floats in the room; otherwise next to the sofa, armchair, bed or desk along a wall.",
  "coffee-table":
    "Centred in front of the sofa, about 30 cm from it; in front of the armchair when there is no sofa.",
  ottoman:
    "In front of the sofa or armchair, about 140 cm out, where it doubles as a footrest or spare seat.",
  rug: "Centred under the coffee table; otherwise under the lower part of the bed, under the dining table, in front of the bathtub or vanity, or in front of the sofa.",
  "dining-table": "In the open middle of the kitchen.",
  bar: "In the open floor of the kitchen, with stools along one side.",
  "lamp-ceiling":
    "Centred over the dining table, bar, coffee table or bed (first one found), otherwise the middle of the room. Pendants hang at about 180 cm; the fan sits flush with the ceiling.",
  "lamp-wall":
    "Mounted at about 125 cm, right beside the bed, mirror, sofa or vanity (first one found); otherwise on a free stretch of back wall.",
  mirror: "Mounted just above the vanity, about 12 cm over its top.",
  hood: "Mounted above the stove at about 145 cm from the floor.",
  "upper-cabinet": "Mounted above every counter and sink, at about 155 cm.",
  "bath-storage":
    "Mounted at about 125 cm above the toilet, the bathtub or the washing machine (first one with space).",
  "desk-chair": "Pulled up to the front of the desk.",
  bench:
    "At the foot of the bed; against a free wall if there is no room there.",
  "dining-chair":
    "Up to four chairs, two along each long side of the dining table.",
  "bar-stool": "Up to three stools in a row along the bar.",
}

const wallName = (w: "R" | "L") => (w === "R" ? "right" : "left")
const list = (xs: string[]) =>
  xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`
const words = (cats: Category[]) => list(cats.map((c) => c.replace("-", " ")))

function role(r: WallRole | undefined) {
  if (!r) return null
  switch (r.kind) {
    case "anchor":
      return `Anchor piece: placed early and centred on the ${wallName(r.wall)} back wall.`
    case "end":
      return `Pushed to the far end of the ${wallName(r.wall)} back wall.`
    case "flank":
      return `Placed right beside the ${words(r.partners)} when the room has one.`
    case "run":
      return "Lined up with the stove, fridge and counter in one continuous kitchen run."
    case "corner":
      return `Goes into a free corner${r.partners ? `, as close as possible to the ${words(r.partners)}` : ""}.`
    case "free":
      return "Goes on any free stretch of wall, close to the other furniture."
  }
}

const money = (n: number) => `$${n.toLocaleString("en-US")}`
const size = (p: Product) => {
  const d = dimensionsCm(p)
  return `${d.w} W x ${d.d} D x ${d.h} H cm`
}

const MOUNTS: Partial<Record<Category, Category[]>> = {
  mirror: ["vanity"],
  hood: ["stove"],
  "upper-cabinet": ["counter", "sink"],
  "bath-storage": ["toilet", "bathtub", "laundry"],
  "lamp-wall": ["bed", "mirror", "sofa", "vanity"],
  "desk-chair": ["desk"],
  bench: ["bed"],
  "dining-chair": ["dining-table"],
  "bar-stool": ["bar"],
  "coffee-table": ["sofa", "armchair"],
  ottoman: ["sofa", "armchair"],
  rug: ["coffee-table", "bed", "dining-table", "bathtub", "vanity", "sofa"],
  "lamp-ceiling": ["dining-table", "bar", "coffee-table", "bed"],
}
const WINDOW_SHY: Partial<Record<Category, string>> = {
  stove: "a hood",
  vanity: "a mirror",
  toilet: "a wall cabinet",
}

const hostsOf = (cat: Category) => [
  ...new Set(
    CATALOG.filter((p) => p.category === cat).flatMap((p) => p.hosts ?? [])
  ),
]
const holders = (cat: Category) =>
  CATALOG.filter((p) => p.placement === "surface" && p.hosts?.includes(cat))
const related = (cat: Category) =>
  (Object.keys(MOUNTS) as Category[]).filter((c) => MOUNTS[c]!.includes(cat))

function generate(cat: Category) {
  const pieces = CATALOG.filter((p) => p.category === cat)
  const prices = pieces.map((p) => p.price)
  const dims = pieces.map(dimensionsCm)
  const rooms = ROOM_TYPES.filter((r) =>
    pieces.some((p) => p.rooms.includes(r))
  )
  const essentialIn = ROOM_TYPES.filter((r) =>
    ESSENTIALS[r].some((g) => g.includes(cat))
  ).map((r) => {
    const group = ESSENTIALS[r].find((g) => g.includes(cat))!
    return group.length > 1
      ? `${roomLabel(r).toLowerCase()} (or a ${words(group.filter((c) => c !== cat))} instead)`
      : roomLabel(r).toLowerCase()
  })
  const sitsOn = hostsOf(cat)
  const holds = holders(cat)
  const near = related(cat)
  const needs = REQUIRES[cat]
  const placements = [...new Set(pieces.map((p) => p.placement))]
  const range = (xs: number[]) =>
    Math.min(...xs) === Math.max(...xs)
      ? `${Math.min(...xs)}`
      : `${Math.min(...xs)}-${Math.max(...xs)}`

  const glance = [
    `Rooms: ${rooms.map((r) => roomLabel(r).toLowerCase()).join(", ")}.`,
    `Pieces in the catalog: ${pieces.length}.`,
    `Price range: ${money(Math.min(...prices))}${prices.length > 1 ? ` to ${money(Math.max(...prices))}` : ""}.`,
    `Sizes: ${range(dims.map((d) => d.w))} cm wide, ${range(dims.map((d) => d.d))} cm deep, ${range(dims.map((d) => d.h))} cm high.`,
    `Styles covered: ${STYLES.filter((s) => pieces.some((p) => p.styles.includes(s))).join(", ")}.`,
    essentialIn.length
      ? `Essential in: ${essentialIn.join("; ")}.`
      : "Optional: chosen only when the brief calls for it.",
    needs ? `Needs one of these in the room first: ${words(needs)}.` : "",
    holds.length
      ? `Can hold on top: ${holds.map((p) => p.name).join(", ")}.`
      : "",
    near.length ? `Other pieces placed relative to it: ${words(near)}.` : "",
  ].filter(Boolean)

  const order = ORDER.indexOf(cat)
  const placement = [
    ...(placements.length === 1
      ? [PLACEMENT[placements[0]]]
      : pieces.map(
          (p) => `${p.name}: ${PLACEMENT[p.placement].toLowerCase()}`
        )),
    SPOT[cat] ?? "",
    role(ROLE[cat]) ?? "",
    sitsOn.length
      ? `Sits on: ${words(sitsOn)} (first one with free space).`
      : "",
    WINDOW_SHY[cat]
      ? `Kept away from windows when ${WINDOW_SHY[cat]} goes above it.`
      : holds.length
        ? "Kept away from windows when something is placed on it."
        : "",
    order >= 0
      ? `Placement order: ${order + 1} of ${ORDER.length} (big anchor pieces go first, things that sit on or hang above others go last).`
      : "",
  ].filter(Boolean)

  const byPrice = [...pieces].sort((a, b) => a.price - b.price)
  const budget =
    byPrice.length === 1
      ? [`Only one option at ${money(byPrice[0].price)}, whatever the budget.`]
      : [
          `Lean: ${byPrice[0].name} (${money(byPrice[0].price)}).`,
          byPrice.length > 2
            ? `Balanced: ${byPrice
                .slice(1, -1)
                .map((p) => `${p.name} (${money(p.price)})`)
                .join(", ")}.`
            : "",
          `Splurge: ${byPrice.at(-1)!.name} (${money(byPrice.at(-1)!.price)}).`,
        ].filter(Boolean)

  const styles = STYLES.map((s) => {
    const match = pieces.filter((p) => p.styles.includes(s))
    return `${styleLabel(s)}: ${match.length ? match.map((p) => p.name).join(", ") : "no exact match, pick the most neutral piece"}.`
  })

  const rank = (p: Product) =>
    byPrice.length === 1
      ? ""
      : byPrice[0] === p
        ? " (cheapest)"
        : byPrice.at(-1) === p
          ? " (most expensive)"
          : ""
  const detail = pieces.map((p) =>
    [
      `### ${p.name}`,
      "",
      `- Id: \`${p.id}\``,
      `- Maker: ${p.maker}`,
      `- Rooms: ${p.rooms.map((r) => roomLabel(r).toLowerCase()).join(", ")}`,
      `- Price: ${money(p.price)}${rank(p)}`,
      `- Styles: ${p.styles.join(", ")}`,
      `- Materials: ${p.materials.join(", ")}`,
      `- Size: ${size(p)}`,
      `- Placement: ${PLACEMENT[p.placement]}${p.hosts ? ` Sits on: ${words(p.hosts)}.` : ""}`,
      `- ${p.description}`,
    ].join("\n")
  )

  const section = (title: string, lines: string[]) =>
    `## ${title}\n\n${lines.map((l) => `- ${l}`).join("\n")}`
  return [
    MARK,
    section("At a glance", glance),
    section("Placement in the room", placement),
    section("Budget", budget),
    section("Style match", styles),
    `## Pieces\n\n${detail.join("\n\n")}`,
  ].join("\n\n")
}

const categories = [...new Set(CATALOG.map((p) => p.category))]
for (const cat of categories) {
  const file = path.join(DIR, `${cat}.md`)
  const current = fs.readFileSync(file, "utf8")
  const manual = current.split(MARK)[0].trimEnd()
  fs.writeFileSync(file, `${manual}\n\n${generate(cat)}\n`)
}
console.log(`wrote ${categories.length} guides`)
