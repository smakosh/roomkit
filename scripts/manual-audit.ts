import { readdirSync, readFileSync } from "node:fs"

import type { SavedManual } from "../components/manual-view"
import { buildModel } from "../lib/model"
import type { Product } from "../lib/types"

const DIR = "public/manuals"
const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]

const faults: string[] = []
const books = new Set<string>()
let steps = 0
let parts = 0
const guided = catalog.filter((p) => p.manual)
for (const p of guided) {
  const fail = (what: string) => faults.push(`${p.id} ${p.name}: ${what}`)
  const guide = JSON.parse(
    readFileSync(`${DIR}/${p.manual!.key}.json`, "utf8")
  ) as SavedManual
  const ids = new Set(buildModel(p.spec, p.dims).parts.map((x) => x.id))
  const placed = guide.steps.flatMap((s) => s.parts)
  steps += guide.steps.length
  parts += ids.size
  for (const url of guide.books) {
    books.add(url)
    if (!/^https:\/\/www\.ikea\.com\/\S+\.pdf$/.test(url))
      fail(`not a PDF: ${url}`)
  }
  if (!guide.books.length) fail("no IKEA manual behind it")
  if (!guide.steps.length) fail("no steps")
  if (placed.length !== new Set(placed).size) fail("a part is added twice")
  for (const id of placed) if (!ids.has(id)) fail(`unknown part ${id}`)
  for (const id of ids) if (!placed.includes(id)) fail(`${id} is never added`)
  for (const s of guide.steps)
    if (!guide.books[s.m - 1] || s.page < 1) fail(`step ${s.no} has no page`)
}
const spare = readdirSync(DIR).length - guided.length
console.log(
  `${guided.length} guides from ${books.size} IKEA manuals, ${steps} steps, ${parts} parts`
)
console.log(`${faults.length} faults, ${spare} files without a product`)
console.log(faults.slice(0, 40).join("\n"))
process.exit(faults.length || spare ? 1 : 0)
