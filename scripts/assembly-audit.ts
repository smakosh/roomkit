// Checks every IKEA product's assembly against what its listing says it is.
// Usage: npm run assembly:audit [-- --sheet]   (--sheet also writes /tmp/assembly-audit/*.html contact sheets)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

import catalog from "../data/ikea/catalog.json" with { type: "json" }
import { assemblyOf, poseOf, recipeOf, type Assembly } from "../lib/assembly"
import {
  projectionOf,
  renderScene,
  sceneOf,
  VIEW_H,
  VIEW_W,
} from "../lib/assembly-scene"
import { bodyOf, boxMesh, prismMesh, type Body } from "../lib/anatomy/solid3d"
import type { Product } from "../lib/types"

const READY = new Set([
  "rug",
  "plant",
  "decor",
  "audio",
  "bin",
  "laundry",
  "fridge",
  "stove",
  "hood",
  "appliance",
  "sink",
  "tv",
  "computer",
])
const ACCESSORY =
  /cover for|lighting str|spare|leg for|cushion for|basket for|rack for|desk pad|bed pocket|seat pad for|candle|desk divider|desk top|table top|tabletop|frame for|insert|accessor|\bpad\b|\blegs?\b$/

const dot = (a: number[], b: number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const separated = (a: Body, b: Body) =>
  a.normals.some((n, f) =>
    b.verts.every((v) => dot(n, v) >= a.offsets[f]! - 0.05)
  )

function finalBodies(a: Assembly) {
  return a.parts
    .map((part) => {
      const pose = poseOf(part, Infinity, 0)
      const s = part.shape
      const mesh =
        s.kind === "box"
          ? boxMesh(s.w, s.d, s.h)
          : prismMesh(s.radius, s.length, s.sides, s.axis, s.taper)
      return { part, pose, body: bodyOf(mesh, pose.rotate, pose.at) }
    })
    .filter((b) => b.pose.visible)
}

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
function countIn(text: string, noun: string) {
  const m = text.match(
    new RegExp(`(\\d+|one|two|three|four|five|six|seven|eight)[- ]${noun}`)
  )
  return m ? (WORDS[m[1]!] ?? Number(m[1])) : null
}

type Check = (
  p: Product,
  a: Assembly,
  names: Map<string, number>
) => string | null
const count = (names: Map<string, number>, ...keys: string[]) =>
  keys.reduce((s, k) => s + (names.get(k) ?? 0), 0)

const CHECKS: Record<string, Check> = {
  "sliding doors slide": (p, a, n) =>
    /sliding/.test(title(p)) && !count(n, "Track")
      ? "no sliding-door track"
      : null,
  "glass doors are glass": (p, a, n) =>
    /glass door|glass-door|glass doors|mirror cab/.test(title(p)) &&
    !count(n, "Glass door")
      ? "no glass door"
      : null,
  "hinged doors are not sliding": (p, a, n) =>
    /\bdoors?\b/.test(title(p)) &&
    !/sliding|glass|open|outdoor|indoor/.test(title(p)) &&
    !count(n, "Door", "Glass door", "Compartment front")
      ? "no door"
      : null,
  "door count": (p, a, n) => {
    const told = countIn(title(p), "doors?")
    if (!told || /sliding/.test(title(p))) return null
    const have = count(n, "Door", "Glass door")
    return have === told ? null : `${have} doors, listing says ${told}`
  },
  "drawer count": (p, a, n) => {
    const told = countIn(title(p), "drawers?")
    if (!told || told > 8) return null
    const have = count(n, "Drawer front", "Drawer")
    return have >= told ? null : `${have} drawers, listing says ${told}`
  },
  "boxes slide in": (p, a, n) =>
    /with box|storage box/.test(title(p)) &&
    a.recipe === "case" &&
    !count(n, "Storage box")
      ? "no storage boxes"
      : null,
  "open units stay open": (p, a, n) =>
    /\bopen\b/.test(title(p)) &&
    !/door/.test(title(p)) &&
    count(n, "Door", "Glass door", "Sliding door")
      ? "open unit got doors"
      : null,
  "metal racks are racks": (p, a) =>
    /\b(ivar|omar|hyllis|bror|boaxel|elvarli|jonaxel|mulig)\b/.test(title(p)) &&
    !/door|drawer|cabinet|box/.test(title(p)) &&
    a.recipe !== "cart"
      ? `recipe ${a.recipe}`
      : null,
  "sit/stand desks lift": (p, a, n) =>
    /sit\/stand|sit-stand/.test(title(p)) && !count(n, "Lift column")
      ? "no lift columns"
      : null,
  "pedestal tables": (p, a, n) =>
    (p.model === "tableRound" || /pedestal/.test(blurb(p))) &&
    Math.abs(p.dims!.w - p.dims!.d) < 12 &&
    !count(n, "Column")
      ? "no column"
      : null,
  "metal-leg tables": (p, a, n) =>
    /adils|olov|krille|linnmon|lagkapten/.test(title(p)) &&
    count(n, "Long rail", "Short rail")
      ? "wooden apron on a metal-leg table"
      : null,
  "extendable tables have a leaf": (p, a, n) =>
    /extendable|extending/.test(title(p)) &&
    p.category !== "bed" &&
    Math.abs(p.dims!.w - p.dims!.d) >= 12 &&
    !count(n, "Extension leaf")
      ? "no leaf"
      : null,
  "POÄNG frame": (p, a) =>
    /poäng|poang/.test(title(p)) &&
    p.category === "armchair" &&
    a.recipe !== "poang"
      ? `recipe ${a.recipe}`
      : null,
  "shell chairs": (p, a) =>
    /tobias|odger|teodores|janinge|adde|melltorp/.test(title(p)) &&
    a.recipe !== "shell"
      ? `recipe ${a.recipe}`
      : null,
  "shell finish follows the listing": (p, a) => {
    if (a.recipe !== "shell") return null
    const seat = a.parts.find((q) => q.name === "Seat shell")
    if (!seat) return "no seat shell"
    const soft =
      !p.materials.some((m) => /plastic|rattan|paper|wood/.test(m)) &&
      /fabric|upholster|cushion|padded|leather|polyester|velvet|boucle|wool|cotton|linen|foam/.test(
        `${blurb(p)} ${p.materials.join(" ")}`
      )
    return (seat.finish === "fabric") === soft
      ? null
      : `seat is ${seat.finish}, listing says ${soft ? "upholstered" : "hard shell"}`
  },
  "wooden chairs": (p, a) =>
    /ingolf|stefan|lisabo|ekedalen|nordviken|skogsta/.test(title(p)) &&
    ["dining-chair", "bar-stool"].includes(p.category) &&
    a.recipe !== "chair"
      ? `recipe ${a.recipe}`
      : null,
  poufs: (p, a) =>
    /pouf/.test(title(p)) && a.recipe !== "pouf" ? `recipe ${a.recipe}` : null,
  "loft beds": (p, a, n) =>
    /\bloft\b/.test(title(p)) &&
    (count(n, "Headboard") !== 1 || !count(n, "Ladder rung"))
      ? "not a single high level with a ladder"
      : null,
  "bunk beds": (p, a, n) =>
    /\bbunk\b/.test(title(p)) && count(n, "Headboard") !== 2
      ? "not two levels"
      : null,
  "upholstered beds": (p, a) =>
    /upholster/.test(title(p)) &&
    !a.parts.some((q) => q.name === "Headboard" && q.finish === "fabric")
      ? "headboard not fabric"
      : null,
  daybeds: (p, a, n) =>
    /daybed/.test(title(p)) && !count(n, "Back panel") ? "no back" : null,
  "chaise sofas": (p, a, n) =>
    p.category === "sofa" &&
    p.dims!.d > 115 &&
    /chaise|corner|sectional|crnr|chs\b/.test(title(p)) &&
    !count(n, "Chaise frame")
      ? "no chaise section"
      : null,
  "multi-head lamps": (p, a, n) => {
    if (!p.category.startsWith("lamp") || p.category === "lamp-wall")
      return null
    const told = countIn(
      title(p),
      "(?:lamps|lights|spotlights|spots|arms|armed|shades)"
    )
    if (!told) return null
    const have = count(n, "Shade")
    return have === Math.min(told, 6)
      ? null
      : `${have} shades, listing says ${told}`
  },
  "work lamps have arms": (p, a) =>
    /work lamp|desk lamp/.test(title(p)) && a.recipe !== "armlamp"
      ? `recipe ${a.recipe}`
      : null,
  "vanities with sinks": (p, a, n) =>
    p.category === "vanity" &&
    /sink|basin|wash/.test(title(p)) &&
    !count(n, "Basin")
      ? "no basin"
      : null,
  "wall cabinets hang": (p, a, n) =>
    (p.category === "upper-cabinet" ||
      /wall cabinet|mirror cab/.test(title(p))) &&
    p.category !== "lamp-wall" &&
    !count(n, "Suspension fitting")
      ? "no suspension fitting"
      : null,
  "changing tables are open": (p, a, n) =>
    /changing/.test(title(p)) && count(n, "Drawer front")
      ? "changing table got drawers"
      : null,
  "kallax grids": (p, a, n) =>
    /kallax/.test(title(p)) &&
    p.category === "shelving" &&
    !count(n, "Divider") &&
    p.dims!.w > 60
      ? "no grid dividers"
      : null,
}

const title = (p: Product) => `${p.name} ${p.type ?? ""}`.toLowerCase()
const blurb = (p: Product) => `${title(p)} ${p.description ?? ""}`.toLowerCase()

const products = catalog as Product[]
const failures: string[] = []
const passed: Record<string, number> = {}
let built = 0
let ready = 0
let clashes = 0
let broken = 0
const sheet: string[] = []
const seenType = new Set<string>()

for (const p of products) {
  const recipe = recipeOf(p)
  if (!recipe) {
    if (!READY.has(p.category) && !ACCESSORY.test(title(p)))
      failures.push(`${p.name} ${p.type} (${p.category}): no recipe`)
    ready++
    continue
  }
  if (!p.dims) continue
  const a = assemblyOf(p, p.dims)
  if (!a) continue
  built++
  for (const part of a.parts) {
    const s = part.shape
    const d = s.kind === "box" ? [s.w, s.d, s.h] : [s.radius, s.length]
    if (
      [...d, ...part.center].some((v) => !Number.isFinite(v)) ||
      d.some((v) => v <= 0)
    ) {
      broken++
      failures.push(
        `${p.name} ${p.type}: part ${part.name} has bad geometry ${JSON.stringify(d)}`
      )
      break
    }
  }
  const bodies = finalBodies(a)
  let clash = 0
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++)
      if (
        !separated(bodies[i]!.body, bodies[j]!.body) &&
        !separated(bodies[j]!.body, bodies[i]!.body)
      ) {
        clash++
        if (clash === 1)
          failures.push(
            `${p.name} ${p.type}: ${bodies[i]!.part.name} runs through ${bodies[j]!.part.name}`
          )
      }
  clashes += clash
  const names = new Map<string, number>()
  for (const part of a.parts)
    names.set(part.name, (names.get(part.name) ?? 0) + 1)
  for (const [name, check] of Object.entries(CHECKS)) {
    const problem = check(p, a, names)
    if (problem) failures.push(`${p.name} ${p.type} [${name}]: ${problem}`)
    else passed[name] = (passed[name] ?? 0) + 1
  }
  if (process.argv.includes("--sheet")) {
    const key = `${p.category}|${(p.type ?? "").replace(/\d+/g, "N").toLowerCase()}`
    if (!seenType.has(key)) {
      seenType.add(key)
      const sc = sceneOf(a, p)
      sheet.push(
        `<div class="c"><b>${key}</b><i>${p.name} ${p.dims.w}×${p.dims.d}×${p.dims.h} · ${recipe}</i><svg class="asm-svg" viewBox="0 0 ${VIEW_W} ${VIEW_H}">${renderScene(sc, projectionOf(sc, 58, 27), Infinity, 0)}</svg></div>`
      )
    }
  }
}

if (sheet.length) {
  mkdirSync("/tmp/assembly-audit", { recursive: true })
  const css = readFileSync("app/globals.css", "utf8")
  const block = css
    .slice(css.indexOf("  .asm {"), css.indexOf("  .asm-corner {"))
    .replace(/^\s*\.dark[^}]*}/m, "")
  const per = 40
  for (let i = 0; i * per < sheet.length; i++)
    writeFileSync(
      `/tmp/assembly-audit/sheet-${i}.html`,
      `<html><head><style>:root{--color-muted:#efe9df;--color-card:#fbf8f2}body{margin:0;background:#fbf8f2;font:10px monospace}.g{display:grid;grid-template-columns:repeat(8,1fr)}.c{border:1px solid #ddd;padding:2px}b,i{display:block;white-space:nowrap;overflow:hidden}i{color:#666}${block}</style></head><body><div class="g asm">${sheet.slice(i * per, (i + 1) * per).join("")}</div></body></html>`
    )
  console.log(
    `wrote ${Math.ceil(sheet.length / per)} contact sheets to /tmp/assembly-audit`
  )
}

console.log(
  `products ${products.length} · built ${built} · ready to use ${ready} · bad geometry ${broken} · overlapping part pairs ${clashes}`
)
for (const [name, n] of Object.entries(passed))
  console.log(`  ${name}: ${n} ok`)
if (failures.length) {
  console.log(`\n${failures.length} problems:`)
  for (const f of failures) console.log("  " + f)
  process.exit(1)
}
console.log("assembly audit passed")
