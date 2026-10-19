import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { classify, isOutdoor, parseMeasure } from "./taxonomy.mjs"

const CAPS = {
  wardrobe: 260,
  shelving: 520,
  plant: 160,
  decor: 99,
  rug: 140,
  dresser: 140,
  desk: 160,
  vanity: 130,
  "lamp-ceiling": 100,
}

const raw = JSON.parse(readFileSync("data/ikea/raw.json", "utf8"))
const groups = new Map()
for (const p of raw) {
  if (!p.sellable || !p.price || !p.url) continue
  const category = classify(p)
  if (!category) continue
  if (category === "plant" && /^plant pot/i.test(p.typeName)) continue
  const outdoor = isOutdoor(p)
  const key = outdoor ? `outdoor:${category}` : category
  groups.set(key, [...(groups.get(key) ?? []), { ...p, category, outdoor }])
}

const selected = []
for (const [key, list] of groups) {
  const category = key.replace(/^outdoor:/, "")
  const seen = new Set()
  const ranked = list
    .sort((a, b) => b.ratingCount - a.ratingCount)
    .filter((p) => {
      const key = `${p.name}|${p.typeName}|${p.measure}|${p.colors.join()}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  selected.push(...ranked.slice(0, CAPS[category] ?? Infinity))
}

const DIMS_FILE = "data/ikea/dims.json"
const dims = existsSync(DIMS_FILE)
  ? JSON.parse(readFileSync(DIMS_FILE, "utf8"))
  : {}

const complete = (p) => (parseMeasure(p.measure)?.parts?.length ?? 0) >= 3
const todo = selected.filter((p) => !complete(p) && !(p.id in dims))
console.log(`selected ${selected.length}, fetching dims for ${todo.length}`)

const NAMES = [
  "Width",
  "Depth",
  "Height",
  "Length",
  "Diameter",
  "Seat height",
  "Max. height",
  "Min. height",
  "Shade diameter",
]

async function pip(p) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(p.url, {
        headers: { "user-agent": "Mozilla/5.0" },
      })
      if (!res.ok) throw new Error(String(res.status))
      const html = await res.text()
      const out = {}
      const re =
        /\{"measure":"([^"]*?(?:\\"[^"]*?)*)","name":"([^"]+)","type":"\d+"\}/g
      let m
      while ((m = re.exec(html))) {
        const name = m[2]
        if (NAMES.includes(name) && !(name in out))
          out[name] = m[1].replace(/\\"/g, '"')
      }
      return out
    } catch {
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
    }
  }
  return {}
}

let done = 0
const queue = [...todo]
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const p = queue.shift()
      dims[p.id] = await pip(p)
      if (++done % 100 === 0) {
        console.log(`${done}/${todo.length}`)
        writeFileSync(DIMS_FILE, JSON.stringify(dims))
      }
    }
  })
)
writeFileSync(DIMS_FILE, JSON.stringify(dims))
writeFileSync("data/ikea/selected.json", JSON.stringify(selected))
const counts = {}
for (const p of selected) counts[p.category] = (counts[p.category] ?? 0) + 1
console.log(selected.length, JSON.stringify(counts))
