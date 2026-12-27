import { readFileSync, writeFileSync } from "node:fs"

import { demoIds } from "../../lib/demo"
import type { Product } from "../../lib/types"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]
const wanted = new Set(demoIds().map((id) => `ikea-${id}`))
const found = catalog.filter((p) => wanted.has(p.id))
writeFileSync("data/ikea/demo.json", JSON.stringify(found))
const gone = [...wanted].filter((id) => !found.some((p) => p.id === id))
console.log(
  `${found.length} pieces for the landing page${gone.length ? `, no longer sold: ${gone.join(", ")}` : ""}`
)
