import { readFileSync, writeFileSync } from "node:fs"
import { classify, isOutdoor } from "./taxonomy.mjs"

const CAPS = {
  sofa: 420,
  armchair: 210,
  ottoman: 80,
  media: 170,
  shelving: 620,
  wardrobe: 300,
  dresser: 170,
  bed: 330,
  desk: 220,
  "dining-table": 150,
  "dining-chair": 160,
  rug: 210,
  plant: 150,
  decor: 130,
  vanity: 170,
  counter: 120,
  "upper-cabinet": 90,
  pantry: 60,
  "wall-shelf": 90,
  "wall-art": 95,
  curtain: 100,
  cushion: 80,
  basket: 70,
  play: 50,
}
const COLOURS = { sofa: 5, armchair: 5, rug: 3, cushion: 6, curtain: 4, bed: 4 }

const raw = JSON.parse(readFileSync("data/ikea/raw.json", "utf8"))
const kept = new Map(
  JSON.parse(readFileSync("data/ikea/catalog.json", "utf8")).map((p) => [
    p.id.replace(/^ikea-/, ""),
    p.category,
  ])
)

const groups = new Map()
for (const p of raw) {
  if (!p.sellable || !p.price || !p.url || !p.image) continue
  const category = classify(p)
  if (!category) continue
  const outdoor = isOutdoor(p)
  const key = outdoor ? `outdoor:${category}` : category
  groups.set(key, [...(groups.get(key) ?? []), { ...p, category, outdoor }])
}

const selected = []
for (const [key, list] of groups) {
  const category = key.replace(/^outdoor:/, "")
  const shapes = new Map()
  const seen = new Set()
  for (const p of list.sort((a, b) => b.ratingCount - a.ratingCount)) {
    const shape = `${p.name}|${p.typeName}|${p.measure ?? ""}`
    const twin = `${shape}|${p.design ?? ""}|${(p.colors ?? []).join()}`
    if (seen.has(twin)) continue
    seen.add(twin)
    shapes.set(shape, [...(shapes.get(shape) ?? []), p])
  }
  const cap = key.startsWith("outdoor:") ? 70 : (CAPS[category] ?? Infinity)
  const colours = COLOURS[category] ?? 3
  const rounds = [...shapes.values()].map((variants) => {
    const old = variants.filter((p) => kept.has(p.id))
    const rest = variants.filter((p) => !kept.has(p.id))
    return [...old, ...rest]
  })
  const picks = []
  for (const variants of rounds)
    for (const p of variants) if (kept.has(p.id)) picks.push(p)
  for (let round = 0; round < colours; round++)
    for (const variants of rounds) {
      const p = variants[round]
      if (p && !picks.includes(p) && picks.length < cap) picks.push(p)
    }
  selected.push(...picks)
}

writeFileSync("data/ikea/selected.json", JSON.stringify(selected))
const counts = {}
for (const p of selected) counts[p.category] = (counts[p.category] ?? 0) + 1
console.log(
  selected.length,
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k}:${v}`)
    .join("  ")
)
console.log(
  `kept ${selected.filter((p) => kept.has(p.id)).length} of ${kept.size} earlier products`
)
