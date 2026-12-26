import type { Product } from "../../lib/types"
import { read } from "./specs"

const count = Number(process.argv[2] ?? 25)
const notes = read<Record<string, { score: number; wrong: string }>>(
  "data/ikea/review.json"
)
const products = read<Product[]>("data/ikea/catalog.json")
const fame = (p: Product) => p.rating?.count ?? 0
const list = products
  .flatMap((p) => {
    const note = notes[p.id.replace("ikea-", "")]
    return note ? [{ p, ...note }] : []
  })
  .sort((a, b) => a.score - b.score || fame(b.p) - fame(a.p))
const mean = list.reduce((s, n) => s + n.score, 0) / list.length
console.log(
  `${list.length} drawings graded against their photo, ${mean.toFixed(1)} of 10 on average\n`
)
for (const { p, score, wrong } of list.slice(0, count))
  console.log(
    `${score}/10  ${p.id}  ${p.name} ${p.type}\n      ${wrong}\n      ${p.url}`
  )
